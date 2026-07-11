"""
Serializers for the User model.
Handles data validation and transformation for API requests/responses.
Includes: User CRUD, Password Policy, 2FA, Permissions.
"""

import logging
from django.utils import timezone
from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth import get_user_model
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import User, Invitation, Permission, RolePermission, SystemSetting

User = get_user_model()
logger = logging.getLogger(__name__)


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Add user role and details to the JWT token response, with lockout and 2FA logic."""

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['username'] = user.username
        token['role'] = user.role
        token['email'] = user.email
        token['two_factor_enabled'] = user.two_factor_enabled
        return token

    def validate(self, attrs):
        # Check account lockout before attempting authentication
        try:
            from django.db import transaction as db_transaction
            from users.models import User as UserModel
            username = attrs.get(self.username_field)

            with db_transaction.atomic():
                user = UserModel.objects.select_for_update().get(username=username)

                # Check if user is locked out
                if user.locked_until and timezone.now() < user.locked_until:
                    remaining_minutes = (user.locked_until - timezone.now()).total_seconds() / 60
                    raise serializers.ValidationError({
                        'error': f'الحساب مقفل. حاول مرة أخرى بعد {int(remaining_minutes)} دقيقة'
                    })

                # Clear lockout if it has expired
                if user.locked_until and timezone.now() >= user.locked_until:
                    user.failed_login_attempts = 0
                    user.locked_until = None
                    user.save(update_fields=['failed_login_attempts', 'locked_until'])
        except UserModel.DoesNotExist:
            pass
        except serializers.ValidationError:
            raise

        try:
            data = super().validate(attrs)
        except Exception as e:
            # Increment failed login attempts on authentication failure
            try:
                from django.db import transaction as db_transaction
                from users.models import User as UserModel
                username = attrs.get(self.username_field)
                with db_transaction.atomic():
                    user = UserModel.objects.select_for_update().get(username=username)
                    user.failed_login_attempts += 1
                    MAX_ATTEMPTS = 5
                    LOCKOUT_MINUTES = 15
                    if user.failed_login_attempts >= MAX_ATTEMPTS:
                        from datetime import timedelta
                        user.locked_until = timezone.now() + timedelta(minutes=LOCKOUT_MINUTES)
                        user.save(update_fields=['failed_login_attempts', 'locked_until'])
                    else:
                        user.save(update_fields=['failed_login_attempts'])
            except UserModel.DoesNotExist:
                pass  # User doesn't exist — nothing to track
            except Exception as e2:
                logger.warning('Failed to update failed login attempts: %s', e2, exc_info=True)
            raise e

        # Reset failed attempts on successful login
        if hasattr(self, 'user') and self.user:
            from django.db import transaction as db_transaction
            with db_transaction.atomic():
                user = User.objects.select_for_update().get(pk=self.user.pk)
                user.failed_login_attempts = 0
                user.locked_until = None
                user.save(update_fields=['failed_login_attempts', 'locked_until'])

        # Check if 2FA is enabled for this user
        if self.user.two_factor_enabled:
            data['requires_2fa'] = True
            # Store the full token in cache for the 2FA verification step
            from django.core.cache import cache
            temp_token_id = f'2fa_{self.user.id}_{timezone.now().timestamp()}'
            cache.set(temp_token_id, {
                'user_id': self.user.id,
                'access': str(data['access']),
                'refresh': str(data['refresh']),
            }, timeout=120)  # 2 minutes to complete 2FA
            data['temp_token'] = temp_token_id
            # Don't return full tokens yet - need 2FA verification
            data.pop('access', None)
            data.pop('refresh', None)
        else:
            data['requires_2fa'] = False
            data['user'] = {
                'id': self.user.id,
                'username': self.user.username,
                'email': self.user.email,
                'first_name': self.user.first_name,
                'last_name': self.user.last_name,
                'role': self.user.role,
                'role_display': self.user.get_role_display(),
                'two_factor_enabled': self.user.two_factor_enabled,
                'must_change_password': self.user.must_change_password,
            }

            # Log login and update last login IP
            self._log_login()

        # Handle remember_me — extend token lifetime
        if attrs.get('remember_me') and 'access' in data and 'refresh' in data:
            from rest_framework_simplejwt.tokens import RefreshToken
            refresh = RefreshToken.for_user(self.user)
            refresh['username'] = self.user.username
            refresh['role'] = self.user.role
            refresh['email'] = self.user.email
            from datetime import timedelta
            refresh.set_exp(lifetime=timedelta(days=30))
            data['access'] = str(refresh.access_token)
            data['refresh'] = str(refresh)

        return data

    def _log_login(self):
        """Log successful login to audit log."""
        try:
            from auditlog.models import AuditLog
            request = self.context.get('request')
            AuditLog.log(
                user=self.user,
                action='login',
                model_name='User',
                object_id=self.user.id,
                object_repr=self.user.username,
                request=request,
            )
            # Update last login IP
            if request:
                ip = request.META.get('REMOTE_ADDR')
                User.objects.filter(pk=self.user.pk).update(last_login_ip=ip)
        except Exception as e:
            logger.warning('Failed to log login: %s', e, exc_info=True)


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""

    password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    password_confirm = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )

    class Meta:
        model = User
        fields = (
            'username', 'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'phone', 'role',
        )
        extra_kwargs = {
            'role': {'default': 'sales'},
        }

    def validate_password(self, value):
        """Validate password with custom validators."""
        from core.validators import (
            MinLengthValidator,
            ComplexityValidator,
            UsernameSimilarityArabicValidator,
            SequentialCharsValidator,
        )
        user = User(username=self.initial_data.get('username', ''))
        MinLengthValidator(8).validate(value, user)
        ComplexityValidator().validate(value, user)
        UsernameSimilarityArabicValidator().validate(value, user)
        SequentialCharsValidator().validate(value, user)
        # Also run Django's built-in validators
        validate_password(value, user)
        return value

    def validate(self, attrs):
        """Validate that passwords match."""
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({
                'password_confirm': 'كلمتا المرور غير متطابقتين'
            })
        return attrs

    def create(self, validated_data):
        """Create a new user with hashed password."""
        validated_data.pop('password_confirm')
        password = validated_data.pop('password')
        validated_data.setdefault('role', 'sales')
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        user.record_password_change(password)
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating user profile (password change excluded)."""

    class Meta:
        model = User
        fields = (
            'first_name', 'last_name', 'email', 'phone',
        )
        extra_kwargs = {
            'email': {'required': False},
        }

    def validate_email(self, value):
        """Ensure email uniqueness."""
        user = self.context['request'].user
        if User.objects.filter(email=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('هذا البريد الإلكتروني مستخدم بالفعل')
        return value


class ChangePasswordSerializer(serializers.Serializer):
    """Serializer for changing user password with enhanced policy."""

    old_password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    new_password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    new_password_confirm = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )

    def validate_new_password(self, value):
        """Validate new password with all custom validators."""
        from core.validators import (
            MinLengthValidator,
            ComplexityValidator,
            PasswordHistoryValidator,
            UsernameSimilarityArabicValidator,
            SequentialCharsValidator,
        )
        user = self.context['request'].user
        MinLengthValidator(8).validate(value, user)
        ComplexityValidator().validate(value, user)
        PasswordHistoryValidator(5).validate(value, user)
        UsernameSimilarityArabicValidator().validate(value, user)
        SequentialCharsValidator().validate(value, user)
        validate_password(value, user)
        return value

    def validate_old_password(self, value):
        """Verify the old password is correct."""
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('كلمة المرور الحالية غير صحيحة')
        return value

    def validate(self, attrs):
        """Validate that new passwords match and are different from old."""
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({
                'new_password_confirm': 'كلمتا المرور الجديدتين غير متطابقتين'
            })
        if attrs['new_password'] == attrs['old_password']:
            raise serializers.ValidationError({
                'new_password': 'كلمة المرور الجديدة يجب أن تكون مختلفة عن الحالية'
            })
        return attrs

    def save(self):
        """Save the new password with policy tracking."""
        user = self.context['request'].user
        new_pw = self.validated_data['new_password']
        user.set_password(new_pw)
        user.save(update_fields=['password'])
        user.record_password_change(new_pw)


class UserSerializer(serializers.ModelSerializer):
    """Serializer for displaying user information."""

    role_display = serializers.CharField(
        source='get_role_display',
        read_only=True,
    )
    two_factor_enabled = serializers.BooleanField(read_only=True)
    must_change_password = serializers.BooleanField(read_only=True)
    days_until_password_expiry = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name',
            'phone', 'role', 'role_display',
            'is_active', 'created_at', 'updated_at',
            'two_factor_enabled', 'must_change_password',
            'days_until_password_expiry',
        )
        read_only_fields = ('id', 'username', 'role', 'is_active', 'created_at', 'updated_at')


class UserAdminSerializer(serializers.ModelSerializer):
    """Serializer for admin user management (full details)."""

    role_display = serializers.CharField(source='get_role_display', read_only=True)
    two_factor_enabled = serializers.BooleanField(read_only=True)
    must_change_password = serializers.BooleanField(read_only=True)
    days_until_password_expiry = serializers.IntegerField(read_only=True)
    last_login_ip = serializers.CharField(read_only=True)
    password_changed_at = serializers.DateTimeField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name',
            'phone', 'role', 'role_display',
            'is_active', 'created_at', 'updated_at',
            'two_factor_enabled', 'must_change_password',
            'days_until_password_expiry', 'last_login_ip',
            'password_changed_at',
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'password_changed_at', 'last_login_ip', 'role', 'is_active')


class UserAdminUpdateSerializer(serializers.ModelSerializer):
    """Serializer for admin updating user details — allows changing role and is_active."""

    role_display = serializers.CharField(source='get_role_display', read_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name',
            'phone', 'role', 'role_display', 'is_active',
        )
        read_only_fields = ('id', 'username')

    def validate_email(self, value):
        user = self.instance
        if User.objects.filter(email=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('هذا البريد الإلكتروني مستخدم بالفعل')
        return value

    def validate_role(self, value):
        valid_roles = [r[0] for r in User.ROLE_CHOICES]
        if value not in valid_roles:
            raise serializers.ValidationError('الدور المحدد غير صالح')
        return value

    def save(self, **kwargs):
        # Capture old role BEFORE super().save() changes it
        old_role = self.instance.role if self.instance else None
        user = super().save(**kwargs)
        # Invalidate permission cache when role changes
        if 'role' in self.validated_data and self.validated_data['role'] != old_role:
            from .permissions import invalidate_user_permission_cache
            invalidate_user_permission_cache(user)
        return user


class UserDetailViewSerializer(serializers.ModelSerializer):
    """Safe serializer for viewing user details — excludes sensitive fields like last_login_ip."""

    role_display = serializers.CharField(source='get_role_display', read_only=True)
    must_change_password = serializers.BooleanField(read_only=True)
    days_until_password_expiry = serializers.IntegerField(read_only=True)

    class Meta:
        model = User
        fields = (
            'id', 'username', 'email', 'first_name', 'last_name',
            'phone', 'role', 'role_display',
            'is_active', 'created_at', 'updated_at',
            'two_factor_enabled', 'must_change_password',
            'days_until_password_expiry',
        )
        read_only_fields = ('id', 'created_at', 'updated_at', 'role', 'is_active')


class UserCreateByAdminSerializer(serializers.ModelSerializer):
    """Serializer for admin creating users with password policy."""

    password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = (
            'username', 'email', 'password', 'password_confirm',
            'first_name', 'last_name', 'phone', 'role', 'must_change_password',
        )

    def validate_password(self, value):
        from core.validators import (
            MinLengthValidator, ComplexityValidator,
            UsernameSimilarityArabicValidator, SequentialCharsValidator,
        )
        user = User(username=self.initial_data.get('username', ''))
        MinLengthValidator(8).validate(value, user)
        ComplexityValidator().validate(value, user)
        UsernameSimilarityArabicValidator().validate(value, user)
        SequentialCharsValidator().validate(value, user)
        validate_password(value, user)
        return value

    def validate(self, attrs):
        if attrs.get('password') != attrs.get('password_confirm'):
            raise serializers.ValidationError({'password_confirm': 'كلمتا المرور غير متطابقتين'})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm', None)
        password = validated_data.pop('password')
        must_change = validated_data.pop('must_change_password', True)
        user = User(**validated_data)
        user.set_password(password)
        user.must_change_password = must_change
        user.save()
        user.record_password_change(password)
        return user


# ===== 2FA Serializers =====

class TwoFactorSetupSerializer(serializers.Serializer):
    """Serializer for initiating 2FA setup."""

    password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )

    def validate_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('كلمة المرور غير صحيحة')
        return value


class TwoFactorVerifySerializer(serializers.Serializer):
    """Serializer for verifying and enabling 2FA."""

    code = serializers.CharField(
        max_length=6,
        min_length=6,
        write_only=True,
    )

    def validate_code(self, value):
        user = self.context['request'].user
        if not user.verify_totp(value):
            raise serializers.ValidationError('رمز التحقق غير صحيح')
        return value


class TwoFactorDisableSerializer(serializers.Serializer):
    """Serializer for disabling 2FA."""

    password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    code = serializers.CharField(
        max_length=6,
        min_length=6,
        write_only=True,
        required=False,
    )

    def validate_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('كلمة المرور غير صحيحة')
        return value

    def validate(self, attrs):
        user = self.context['request'].user
        if user.two_factor_enabled:
            code = attrs.get('code')
            if code and not user.verify_totp(code):
                raise serializers.ValidationError({'code': 'رمز التحقق غير صحيح'})
        return attrs


class TwoFactorLoginSerializer(serializers.Serializer):
    """Serializer for 2FA verification during login."""

    code = serializers.CharField(
        max_length=6,
        min_length=6,
        write_only=True,
    )


# ===== Permission Serializers =====

class PermissionSerializer(serializers.ModelSerializer):
    """Serializer for permission objects."""

    module_display = serializers.CharField(source='get_module_display', read_only=True)
    action_display = serializers.CharField(source='get_action_display', read_only=True)

    class Meta:
        model = Permission
        fields = ('id', 'module', 'module_display', 'action', 'action_display',
                  'code', 'description')


class RolePermissionSerializer(serializers.ModelSerializer):
    """Serializer for role-permission mappings."""

    permission_detail = PermissionSerializer(source='permission', read_only=True)

    class Meta:
        model = RolePermission
        fields = ('id', 'role', 'permission', 'permission_detail', 'created_at')
        read_only_fields = ('id', 'created_at')


class RolePermissionUpdateSerializer(serializers.Serializer):
    """Serializer for bulk updating role permissions."""

    role = serializers.ChoiceField(choices=User.ROLE_CHOICES)
    permission_ids = serializers.ListField(
        child=serializers.IntegerField(),
        allow_empty=True,
    )

    def validate_permission_ids(self, value):
        existing = Permission.objects.filter(id__in=value).count()
        if existing != len(value):
            raise serializers.ValidationError('بعض الصلاحيات غير موجودة')
        return value


class PermissionCheckSerializer(serializers.Serializer):
    """Serializer for checking if user has a specific permission."""

    code = serializers.CharField(max_length=60)


class SystemSettingSerializer(serializers.ModelSerializer):
    """Serializer for system settings."""

    class Meta:
        model = SystemSetting
        fields = ('id', 'key', 'value', 'description', 'updated_at')


# ===== Forgot / Reset Password Serializers =====

class ForgotPasswordSerializer(serializers.Serializer):
    """Serializer for requesting a password reset code."""

    email = serializers.EmailField()

    # Note: Email existence check is intentionally NOT done here
    # to prevent email enumeration attacks. The view handles
    # non-existent emails gracefully by returning a generic success message.


class ResetPasswordSerializer(serializers.Serializer):
    """Serializer for verifying reset code and setting new password."""

    email = serializers.EmailField()
    code = serializers.CharField(max_length=6, min_length=6)
    new_password = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )
    new_password_confirm = serializers.CharField(
        write_only=True,
        style={'input_type': 'password'},
    )

    # Note: Email existence check is intentionally NOT done here
    # to prevent email enumeration attacks. The view handles
    # non-existent emails gracefully.

    def validate_new_password(self, value):
        from core.validators import (
            MinLengthValidator,
            ComplexityValidator,
            UsernameSimilarityArabicValidator,
            SequentialCharsValidator,
            PasswordHistoryValidator,
        )
        email = self.initial_data.get('email', '')
        # Fetch the real user to check password history
        try:
            real_user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            real_user = None
        user = User(username=email.split('@')[0])
        MinLengthValidator(8).validate(value, user)
        ComplexityValidator().validate(value, user)
        UsernameSimilarityArabicValidator().validate(value, user)
        SequentialCharsValidator().validate(value, user)
        if real_user:
            PasswordHistoryValidator(5).validate(value, real_user)
        validate_password(value, user)
        return value

    def validate(self, attrs):
        if attrs.get('new_password') != attrs.get('new_password_confirm'):
            raise serializers.ValidationError({
                'new_password_confirm': 'كلمتا المرور غير متطابقتين'
            })
        return attrs


class PasswordPolicySerializer(serializers.Serializer):
    """Serializer for getting/setting password policy."""

    min_length = serializers.IntegerField(default=8, min_value=6, max_value=128)
    require_uppercase = serializers.BooleanField(default=True)
    require_lowercase = serializers.BooleanField(default=True)
    require_digit = serializers.BooleanField(default=True)
    require_special = serializers.BooleanField(default=True)
    password_expiry_days = serializers.IntegerField(default=90, min_value=0, max_value=365)
    password_history_count = serializers.IntegerField(default=5, min_value=0, max_value=20)


# ===== Invitation Serializers =====

class InvitationCreateSerializer(serializers.Serializer):
    """Serializer for creating employee invitations (admin/HR only)."""
    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=User.ROLE_CHOICES)
    first_name = serializers.CharField(max_length=100, required=False, default='', allow_blank=True)
    last_name = serializers.CharField(max_length=100, required=False, default='', allow_blank=True)
    phone = serializers.CharField(max_length=20, required=False, default='', allow_blank=True)

    def validate_email(self, value):
        email = value.lower().strip()
        # Check if user already exists
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError('يوجد مستخدم مسجل بهذا البريد الإلكتروني بالفعل')
        # Check if invitation already pending
        if Invitation.objects.filter(email__iexact=email, status='pending').exists():
            raise serializers.ValidationError('يوجد دعوة معلقة لهذا البريد الإلكتروني بالفعل')
        return email

    def validate_role(self, value):
        allowed_roles = ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager', 'warehouse']
        if value not in allowed_roles:
            raise serializers.ValidationError('الدور المحدد غير صالح')
        return value


class InvitationAcceptSerializer(serializers.Serializer):
    """Serializer for accepting an invitation."""
    token = serializers.CharField()
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})
    password_confirm = serializers.CharField(write_only=True, style={'input_type': 'password'})

    def validate_token(self, value):
        try:
            invitation = Invitation.objects.select_related('invited_by').get(token=value)
        except Invitation.DoesNotExist:
            raise serializers.ValidationError('رمز الدعوة غير صالح')

        if invitation.status != 'pending':
            raise serializers.ValidationError('هذه الدعوة غير صالحة أو تم استخدامها بالفعل')
        if invitation.is_expired:
            invitation.status = 'expired'
            invitation.save(update_fields=['status'])
            raise serializers.ValidationError('انتهت صلاحية هذه الدعوة')

        self.context['invitation'] = invitation
        return value

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError('اسم المستخدم مستخدم بالفعل')
        return value

    def validate(self, attrs):
        if attrs.get('password') != attrs.get('password_confirm'):
            raise serializers.ValidationError({
                'password_confirm': 'كلمتا المرور غير متطابقتين'
            })

        # Validate password strength
        from core.validators import (
            MinLengthValidator, ComplexityValidator,
            UsernameSimilarityArabicValidator, SequentialCharsValidator,
        )
        user = User(username=attrs.get('username', ''))
        MinLengthValidator(8).validate(attrs['password'], user)
        ComplexityValidator().validate(attrs['password'], user)
        UsernameSimilarityArabicValidator().validate(attrs['password'], user)
        SequentialCharsValidator().validate(attrs['password'], user)
        validate_password(attrs['password'], user)

        return attrs


class InvitationListSerializer(serializers.ModelSerializer):
    """Serializer for listing invitations."""
    invited_by_name = serializers.CharField(source='invited_by.get_full_name', read_only=True)
    invited_by_username = serializers.CharField(source='invited_by.username', read_only=True)
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Invitation
        fields = (
            'id', 'email', 'role', 'role_display', 'first_name', 'last_name',
            'invited_by_name', 'invited_by_username',
            'status', 'status_display', 'created_at', 'expires_at', 'accepted_at',
        )
        read_only_fields = fields
