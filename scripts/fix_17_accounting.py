#!/usr/bin/env python3
"""Fix #17b: Convert accounting/cost_allocation_views.py and multicurrency_views.py."""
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

def determine_action(perm_class, cls_name, bases):
    """Determine the appropriate permission_action."""
    if 'IsAuthenticated' in perm_class:
        if 'Create' in cls_name and 'ListCreate' not in cls_name:
            return 'create'
        elif 'Update' in cls_name:
            return 'edit'
        elif 'Delete' in cls_name:
            return 'delete'
        elif 'Execute' in cls_name:
            return 'edit'
        elif 'Batch' in cls_name:
            return 'edit'
        elif 'Convert' in cls_name:
            return 'view'
        elif 'ListCreateAPIView' in bases:
            return "{'get': 'view', 'post': 'create'}"
        elif 'RetrieveUpdateAPIView' in bases:
            return "{'get': 'view', 'put': 'edit', 'patch': 'edit'}"
        else:
            return 'view'
    elif 'IsAdmin' in perm_class and 'Accountant' not in perm_class:
        if 'Create' in cls_name:
            return 'create'
        elif 'Delete' in cls_name:
            return 'delete'
        elif 'Update' in cls_name:
            return 'edit'
        else:
            return 'edit'
    else:
        # IsAccountantOrAdmin
        if 'Create' in cls_name:
            return 'create'
        elif 'Update' in cls_name:
            return 'edit'
        elif 'Execute' in cls_name:
            return 'edit'
        elif 'Detail' in cls_name:
            return 'view'
        else:
            return 'edit'

def convert_file(filepath, module_name):
    content = read(filepath)
    original = content
    changes = 0

    # Remove all permission_classes lines (only those with non-AllowAny)
    perm_re = re.compile(r'^    permission_classes = \[([^\]]+)\]\n', re.MULTILINE)
    
    # We need to know which classes we're modifying
    lines = content.split('\n')
    class_info = {}  # line_idx -> (cls_name, bases, perm_class)
    
    current_cls = None
    current_bases = ''
    for i, line in enumerate(lines):
        cls_match = re.match(r'^class (\w+)\(([^)]+)\):', line)
        if cls_match:
            current_cls = cls_match.group(1)
            current_bases = cls_match.group(2)
        
        if current_cls and 'permission_classes' in line:
            perm_match = re.search(r'permission_classes = \[([^\]]+)\]', line)
            if perm_match and 'AllowAny' not in perm_match.group(1):
                class_info[i] = (current_cls, current_bases, perm_match.group(1).strip())
        
        # Reset at next class or top-level non-indented
        if line.startswith('class ') or (line and not line[0].isspace() and not line.startswith('#') and not line.startswith('"""')):
            if 'class ' in line:
                pass  # new class
            elif current_cls:
                current_cls = None  # end of class section (rough heuristic)

    # Now process: for each class with permission_classes, 
    # 1. Add PermissionRequiredMixin to bases
    # 2. Remove permission_classes line
    # 3. Add permission_module and permission_action
    
    # Process from bottom to top to maintain line numbers
    for line_idx in sorted(class_info.keys(), reverse=True):
        cls_name, bases, perm_class = class_info[line_idx]
        action = determine_action(perm_class, cls_name, bases)
        
        # Format action
        if isinstance(action, dict):
            action_str = '{' + ', '.join("'" + k + "': '" + v + "'" for k, v in action.items()) + '}'
        else:
            action_str = "'" + action + "'"
        
        # Find the class definition line
        cls_line_idx = line_idx
        while cls_line_idx > 0:
            if re.match(r'^class ' + re.escape(cls_name) + r'\(', lines[cls_line_idx]):
                break
            cls_line_idx -= 1
        
        # Add PermissionRequiredMixin to bases
        if 'PermissionRequiredMixin' not in lines[cls_line_idx]:
            lines[cls_line_idx] = lines[cls_line_idx].replace(
                'class ' + cls_name + '(',
                'class ' + cls_name + '(PermissionRequiredMixin, '
            )
            changes += 1
        
        # Find docstring end (or class line if no docstring)
        insert_idx = cls_line_idx + 1
        if insert_idx < len(lines) and lines[insert_idx].strip().startswith('"""'):
            doc_end = insert_idx
            # Count quotes to find end of docstring
            content_in_doc = lines[insert_idx]
            if content_in_doc.count('"""') >= 2:
                doc_end = insert_idx
            else:
                doc_end = insert_idx + 1
                while doc_end < len(lines) and '"""' not in lines[doc_end][3:]:
                    doc_end += 1
            insert_idx = doc_end + 1
        elif insert_idx < len(lines) and lines[insert_idx].strip().startswith("'''"):
            doc_end = insert_idx
            content_in_doc = lines[insert_idx]
            if content_in_doc.count("'''") >= 2:
                doc_end = insert_idx
            else:
                doc_end = insert_idx + 1
                while doc_end < len(lines) and "'''" not in lines[doc_end][3:]:
                    doc_end += 1
            insert_idx = doc_end + 1
        
        # Remove permission_classes line
        if lines[line_idx].strip().startswith('permission_classes'):
            lines.pop(line_idx)
            changes += 1
        
        # Insert permission attributes (only if not already present nearby)
        # Check if already exists
        nearby = '\n'.join(lines[cls_line_idx:min(cls_line_idx + 10, len(lines))])
        if 'permission_module' not in nearby:
            lines.insert(insert_idx, "    permission_module = '" + module_name + "'")
            lines.insert(insert_idx + 1, "    permission_action = " + action_str)
            changes += 1
    
    content = '\n'.join(lines)
    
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
    files = [
        ('backend/accounting/cost_allocation_views.py', 'accounting'),
        ('backend/accounting/multicurrency_views.py', 'accounting'),
    ]
    total = 0
    for rel, mod in files:
        total += convert_file(os.path.join(BASE, rel), mod)
    print(f"\nTotal: {total} changes")