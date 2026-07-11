#!/usr/bin/env python3
"""Fix projects/views.py - convert all legacy permission patterns."""
import re, ast, os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PATH = os.path.join(BASE, 'backend', 'projects', 'views.py')

with open(PATH, 'r') as f:
    content = f.read()

original = content

# 1. Add import
if 'from core.decorators import PermissionRequiredMixin' not in content:
    content = content.replace(
        'from .serializers import (',
        'from core.decorators import PermissionRequiredMixin\n\nfrom .serializers import ('
    )

# 2. Remove ALL get_permissions() methods (they're all 4-space indented inside classes)
# Pattern: starts with 4 spaces + def get_permissions, body lines start with 8+ spaces
content = re.sub(
    r'\n    def get_permissions\(self\):\n(?:        .*\n)*',
    '\n',
    content
)

# 3. Remove ALL permission_classes = [...] lines
content = re.sub(r'\n    permission_classes = \[[^\]]+\]\n', '\n', content)

# 4. Now add PermissionRequiredMixin to class bases and add permission attributes
# Parse with AST to find all class names and their original patterns

# First, let's identify which classes need which action based on name patterns
# Delete views -> 'delete', Create views -> 'create', Update/Edit views -> 'edit'
# Export views -> 'export', Stats/Report/Gantt/RiskMatrix views -> 'view'
# List views -> need dict for get=create, List/Detail views -> need dict for get=view, put/patch=edit

# For classes that had get_permissions returning IsAdminUser for POST/PUT/PATCH/DELETE
# and IsAuthenticated for GET, the pattern was:
#   ListCreate: GET=view, POST=create(edit for admin-like)
#   RetrieveUpdate: GET=view, PUT/PATCH=edit
# Since ALL project write ops were IsAdminUser, we use 'edit' for create/update/delete

# Map of class suffix to default action mapping
def get_perm_attrs(cls_name, original_line):
    """Determine permission_module and permission_action for a class."""
    module = 'projects'
    
    if 'Delete' in cls_name:
        return module, "'delete'"
    elif 'Export' in cls_name:
        return module, "'export'"
    elif 'Stats' in cls_name or 'Report' in cls_name or 'Gantt' in cls_name or 'RiskMatrix' in cls_name or 'EVM' in cls_name:
        return module, "'view'"
    elif 'ListView' in cls_name:
        # Check if it's ListCreate (had get_permissions with IsAdminUser for POST)
        if 'ListCreate' in original_line:
            return module, "{'get': 'view', 'post': 'create'}"
        return module, "'view'"
    elif 'DetailView' in cls_name:
        # RetrieveUpdate -> get=view, put/patch=edit
        if 'RetrieveUpdate' in original_line:
            return module, "{'get': 'view', 'put': 'edit', 'patch': 'edit'}"
        return module, "'view'"
    elif 'CreateView' in cls_name:
        return module, "'create'"
    elif 'UpdateView' in cls_name:
        return module, "'edit'"
    else:
        return module, "'view'"

# Find all class definitions and add PermissionRequiredMixin + attrs
# We need to process from bottom to top to avoid offset shifts

class_pattern = re.compile(r'^(class \w+\([^)]+\)):', re.MULTILINE)
matches = list(class_pattern.finditer(content))

# Process in reverse to maintain offsets
for m in reversed(matches):
    cls_def = m.group(1)
    cls_name_match = re.match(r'class (\w+)', cls_def)
    if not cls_name_match:
        continue
    cls_name = cls_name_match.group(1)
    
    # Skip if already has PermissionRequiredMixin
    if 'PermissionRequiredMixin' in cls_def:
        continue
    
    # Add PermissionRequiredMixin as first base
    new_def = cls_def.replace('class ' + cls_name + '(', 'class ' + cls_name + '(PermissionRequiredMixin, ')
    
    module, action = get_perm_attrs(cls_name, cls_def)
    
    # Find the end of the class definition line and the docstring
    # Insert permission attrs after the docstring
    line_end = m.end()
    
    # Find the docstring (next line starting with 4 spaces + """)
    docstring_pattern = re.compile(r'\n    """[^"]*"""\n', re.DOTALL)
    doc_match = docstring_pattern.match(content, line_end)
    
    if doc_match:
        insert_pos = doc_match.end()
    else:
        insert_pos = line_end + 1
    
    # Check if permission attrs already exist
    next_chunk = content[insert_pos:insert_pos + 200]
    if 'permission_module' in next_chunk:
        continue
    
    # Insert permission attributes
    insert_text = "\n    permission_module = '{}'\n    permission_action = {}\n".format(module, action)
    content = content[:insert_pos] + insert_text + content[insert_pos:]

# Clean up multiple blank lines
content = re.sub(r'\n{4,}', '\n\n\n', content)

# Verify syntax
try:
    ast.parse(content)
except SyntaxError as e:
    print(f"SYNTAX ERROR: {e}")
    # Revert
    with open(PATH, 'w') as f:
        f.write(original)
    raise

# Write
with open(PATH, 'w') as f:
    f.write(content)

print("projects/views.py: converted successfully, syntax OK")

# Verify no legacy patterns remain
legacy_count = 0
for pat in [r'permission_classes\s*=', r'def get_permissions\(', r'IsAdminUser', r'IsPurchasingOrAdmin']:
    matches = re.findall(pat, content)
    if matches:
        legacy_count += len(matches)
        print(f"  WARNING: still found {len(matches)} instances of {pat}")

if legacy_count == 0:
    print("  All legacy patterns removed!")