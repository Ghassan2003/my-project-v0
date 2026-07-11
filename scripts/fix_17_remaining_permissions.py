#!/usr/bin/env python3
"""
Fix #17: Convert ALL remaining legacy permission patterns across non-standard view files.
Files: accounting/closure_views.py, accounting/cost_allocation_views.py,
       accounting/multicurrency_views.py, hr/enhanced_views.py,
       hr/reports.py, hr/org_chart.py, hr/training_urls.py, hr/recruitment_urls.py
"""
import ast, re, os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read(path):
    with open(path, 'r') as f:
        return f.read()

def write(path, content):
    with open(path, 'w') as f:
        f.write(content)

def verify(path):
    with open(path, 'r') as f:
        try:
            ast.parse(f.read())
            return True, None
        except SyntaxError as e:
            return False, str(e)

# Maps: permission_class_name -> (module, action)
PERM_MAP = {
    'permissions.IsAuthenticated': ('view', None),      # action depends on HTTP method
    'IsAuthenticated': ('view', None),
    'IsAccountantOrAdmin': ('edit', None),
    'IsAdmin': ('edit', None),
    'IsHROrAdmin': ('edit', None),
}

def determine_action(perm_class, cls_name, has_post=False):
    """Determine the appropriate permission_action."""
    if 'IsAuthenticated' in perm_class:
        # IsAuthenticated -> view for reads, but check class name
        if 'Create' in cls_name:
            return 'create'
        elif 'Update' in cls_name or 'Edit' in cls_name:
            return 'edit'
        elif 'Delete' in cls_name:
            return 'delete'
        elif 'Export' in cls_name:
            return 'export'
        elif 'Execute' in cls_name or 'Approve' in cls_name or 'Hire' in cls_name or 'Close' in cls_name:
            return 'edit'
        elif 'Reopen' in cls_name:
            return 'edit'
        elif 'Convert' in cls_name:
            return 'view'
        elif 'List' in cls_name and has_post:
            return {'get': 'view', 'post': 'create'}
        elif 'Detail' in cls_name:
            # Check if RetrieveUpdate
            return 'view'
        else:
            return 'view'
    elif 'IsAdmin' in perm_class and 'Accountant' not in perm_class:
        if 'Create' in cls_name:
            return 'create'
        elif 'Delete' in cls_name:
            return 'delete'
        elif 'Update' in cls_name:
            return 'edit'
        elif 'Close' in cls_name or 'Reopen' in cls_name or 'Execute' in cls_name:
            return 'edit'
        elif 'Batch' in cls_name:
            return 'edit'
        else:
            return 'edit'
    else:
        # IsAccountantOrAdmin, IsHROrAdmin
        if 'Create' in cls_name:
            return 'create'
        elif 'Delete' in cls_name:
            return 'delete'
        elif 'Update' in cls_name:
            return 'edit'
        elif 'Execute' in cls_name:
            return 'edit'
        elif 'Approve' in cls_name or 'Hire' in cls_name:
            return 'edit'
        elif 'Close' in cls_name:
            return 'edit'
        elif 'Reopen' in cls_name:
            return 'edit'
        elif 'Detail' in cls_name and 'Update' in cls_name:
            return {'get': 'view', 'put': 'edit', 'patch': 'edit'}
        else:
            return 'edit'

def convert_file(filepath, module_name):
    """Convert a single file's legacy permission patterns."""
    content = read(filepath)
    original = content
    changes = 0

    # 1. Add PermissionRequiredMixin import if not present
    if 'from core.decorators import PermissionRequiredMixin' not in content:
        # Find the last import line and add after it
        import_match = re.search(r'^(from .+ import .+)$', content, re.MULTILINE)
        if import_match:
            insert_pos = import_match.end()
            content = content[:insert_pos] + '\nfrom core.decorators import PermissionRequiredMixin' + content[insert_pos:]
            changes += 1

    # 2. Remove all get_permissions() methods
    get_perms_re = re.compile(r'\n    def get_permissions\(self\):\n(?:        .*\n)*')
    new_content = get_perms_re.sub('\n', content)
    if new_content != content:
        content = new_content
        changes += 1

    # 3. Find classes with permission_classes and convert them
    # Parse class-by-class using regex
    # Find each class definition and its permission_classes line
    
    lines = content.split('\n')
    new_lines = []
    i = 0
    while i < len(lines):
        line = lines[i]
        
        # Check if this is a class line
        if re.match(r'^class \w+', line):
            cls_match = re.match(r'^class (\w+)', line)
            cls_name = cls_match.group(1)
            
            # Collect class header lines (until we hit a method or non-attribute)
            class_header = [line]
            j = i + 1
            perm_line_idx = None
            has_perm_mixin = 'PermissionRequiredMixin' in line
            
            # Check if class uses ListCreateAPIView (has POST)
            has_list_create = 'ListCreateAPIView' in line
            
            while j < len(lines):
                l = lines[j]
                # Stop at method definitions
                if re.match(r'    def \w+', l):
                    break
                # Stop at blank line followed by non-attribute
                if l.strip() == '' and j + 1 < len(lines) and not re.match(r'    \w', lines[j + 1]):
                    class_header.append(l)
                    j += 1
                    break
                class_header.append(l)
                if 'permission_classes' in l:
                    perm_line_idx = len(class_header) - 1
                j += 1
            
            if perm_line_idx is not None:
                perm_line = class_header[perm_line_idx]
                perm_match = re.search(r'permission_classes = \[([^\]]+)\]', perm_line)
                if perm_match:
                    perm_class = perm_match.group(1).strip()
                    action = determine_action(perm_class, cls_name, has_list_create)
                    
                    # Add PermissionRequiredMixin to class bases if not present
                    if not has_perm_mixin:
                        class_header[0] = class_header[0].replace(
                            'class ' + cls_name + '(',
                            'class ' + cls_name + '(PermissionRequiredMixin, '
                        )
                        has_perm_mixin = True
                        changes += 1
                    
                    # Remove permission_classes line
                    class_header.pop(perm_line_idx)
                    changes += 1
                    
                    # Check if permission_module already exists in header
                    header_text = '\n'.join(class_header)
                    if 'permission_module' not in header_text:
                        # Format action
                        if isinstance(action, dict):
                            action_str = '{' + ', '.join(f"'{k}': '{v}'" for k, v in action.items()) + '}'
                        else:
                            action_str = "'" + action + "'"
                        
                        # Insert after docstring or after class line
                        insert_idx = 1
                        if insert_idx < len(class_header) and '"""' in class_header[insert_idx]:
                            # Multi-line docstring
                            end_doc = insert_idx
                            while end_doc < len(class_header) and '"""' not in class_header[end_doc][3:]:
                                end_doc += 1
                            insert_idx = end_doc + 1
                        elif insert_idx < len(class_header) and "'''" in class_header[insert_idx]:
                            end_doc = insert_idx
                            while end_doc < len(class_header) and "'''" not in class_header[end_doc][3:]:
                                end_doc += 1
                            insert_idx = end_doc + 1
                        
                        class_header.insert(insert_idx, f"    permission_module = '{module_name}'")
                        class_header.insert(insert_idx + 1, f"    permission_action = {action_str}")
                        changes += 1
            
            new_lines.extend(class_header)
            i = j
        else:
            new_lines.append(line)
            i += 1
    
    content = '\n'.join(new_lines)
    
    # Clean up multiple blank lines
    content = re.sub(r'\n{4,}', '\n\n\n', content)
    
    if content != original:
        write(filepath, content)
        ok, err = verify(filepath)
        if not ok:
            print(f"  SYNTAX ERROR in {filepath}: {err}")
            write(filepath, original)
            return 0
        print(f"  {filepath}: {changes} changes, syntax OK")
        return changes
    else:
        print(f"  {filepath}: already clean")
        return 0


if __name__ == '__main__':
    print('=' * 60)
    print('Fix #17: Convert remaining legacy permission patterns')
    print('=' * 60)
    
    files = [
        ('backend/accounting/closure_views.py', 'accounting'),
        ('backend/accounting/cost_allocation_views.py', 'accounting'),
        ('backend/accounting/multicurrency_views.py', 'accounting'),
        ('backend/hr/enhanced_views.py', 'hr'),
        ('backend/hr/reports.py', 'hr'),
        ('backend/hr/org_chart.py', 'hr'),
        ('backend/hr/training_urls.py', 'hr'),
        ('backend/hr/recruitment_urls.py', 'hr'),
    ]
    
    total_changes = 0
    for rel_path, module in files:
        filepath = os.path.join(BASE, rel_path)
        if not os.path.exists(filepath):
            print(f"  {rel_path}: NOT FOUND, skipping")
            continue
        changes = convert_file(filepath, module)
        total_changes += changes
    
    print(f'\nTotal changes across all files: {total_changes}')