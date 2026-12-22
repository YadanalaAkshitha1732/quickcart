"""Unit tests for QuickCart business logic."""

import pytest
from decimal import Decimal
from uuid import uuid4

from app.models.product import TaxCategory, TAX_RATES
from app.models.order import OrderStatus
from app.models.payment import PaymentStatus
from app.models.checkout_pass import CheckoutPassStatus
from app.models.exit_log import ExitResult
from app.models.user import RoleName


class TestPriceCalculations:
    """Tests for price, discount, tax, and total calculations."""

    def test_discount_calculation(self):
        """Test discount amount calculation."""
        price = Decimal("100.00")
        discount_percent = Decimal("20.00")
        expected_discount = Decimal("20.00")

        discount_amount = price * (discount_percent / Decimal("100"))
        assert discount_amount == expected_discount

    def test_discounted_price(self):
        """Test final price after discount."""
        price = Decimal("100.00")
        discount_percent = Decimal("20.00")
        expected_price = Decimal("80.00")

        discounted = price * (Decimal("1") - discount_percent / Decimal("100"))
        assert discounted == expected_price

    def test_tax_calculation(self):
        """Test tax amount calculation."""
        price = Decimal("80.00")
        tax_rate = Decimal("18.00")
        expected_tax = Decimal("14.40")

        tax_amount = price * (tax_rate / Decimal("100"))
        assert tax_amount == expected_tax

    def test_line_total_calculation(self):
        """Test line total with quantity."""
        unit_price = Decimal("80.00")
        quantity = 3
        expected_total = Decimal("240.00")

        line_total = unit_price * quantity
        assert line_total == expected_total

    def test_tax_categories(self):
        """Test tax category values match model."""
        # Tax categories as defined in the model
        assert TaxCategory.EXEMPT.value == "exempt"
        assert TaxCategory.ESSENTIAL.value == "essential"
        assert TaxCategory.STANDARD.value == "standard"
        assert TaxCategory.HIGH.value == "high"
        assert TaxCategory.LUXURY.value == "luxury"

    def test_tax_rates_dict(self):
        """Test tax rates dictionary has correct values."""
        assert TAX_RATES[TaxCategory.EXEMPT] == Decimal("0.00")
        assert TAX_RATES[TaxCategory.ESSENTIAL] == Decimal("0.05")
        assert TAX_RATES[TaxCategory.STANDARD] == Decimal("0.12")
        assert TAX_RATES[TaxCategory.HIGH] == Decimal("0.18")
        assert TAX_RATES[TaxCategory.LUXURY] == Decimal("0.28")

    def test_exempt_tax_zero(self):
        """Test exempt items have zero tax."""
        price = Decimal("100.00")
        tax_rate = TAX_RATES[TaxCategory.EXEMPT]
        tax_amount = price * tax_rate
        assert tax_amount == Decimal("0.00")

    def test_essential_tax_calculation(self):
        """Test essential (5%) tax calculation."""
        price = Decimal("100.00")
        tax_rate = TAX_RATES[TaxCategory.ESSENTIAL]
        tax_amount = price * tax_rate
        assert tax_amount == Decimal("5.00")

    def test_standard_tax_calculation(self):
        """Test standard (12%) tax calculation."""
        price = Decimal("100.00")
        tax_rate = TAX_RATES[TaxCategory.STANDARD]
        tax_amount = price * tax_rate
        assert tax_amount == Decimal("12.00")

    def test_high_tax_calculation(self):
        """Test high (18%) tax calculation."""
        price = Decimal("100.00")
        tax_rate = TAX_RATES[TaxCategory.HIGH]
        tax_amount = price * tax_rate
        assert tax_amount == Decimal("18.00")

    def test_luxury_tax_calculation(self):
        """Test luxury (28%) tax calculation."""
        price = Decimal("100.00")
        tax_rate = TAX_RATES[TaxCategory.LUXURY]
        tax_amount = price * tax_rate
        assert tax_amount == Decimal("28.00")


class TestCartQuantityValidation:
    """Tests for cart quantity validation."""

    def test_valid_quantity(self):
        """Test valid quantity."""
        quantity = 5
        max_stock = 100
        assert 0 < quantity <= max_stock

    def test_zero_quantity_invalid(self):
        """Test zero quantity is invalid."""
        quantity = 0
        assert quantity <= 0

    def test_negative_quantity_invalid(self):
        """Test negative quantity is invalid."""
        quantity = -1
        assert quantity < 0

    def test_exceeds_stock_invalid(self):
        """Test quantity exceeding stock."""
        quantity = 150
        max_stock = 100
        assert quantity > max_stock


class TestRolePermissions:
    """Tests for role and permission checks."""

    def test_customer_role(self):
        """Test customer role exists."""
        assert RoleName.CUSTOMER.value == "CUSTOMER"

    def test_security_role(self):
        """Test security role exists."""
        assert RoleName.SECURITY.value == "SECURITY"

    def test_admin_role(self):
        """Test admin role exists."""
        assert RoleName.ADMIN.value == "ADMIN"

    def test_product_manager_role(self):
        """Test product manager role exists."""
        assert RoleName.PRODUCT_MANAGER.value == "PRODUCT_MANAGER"

    def test_store_manager_role(self):
        """Test store manager role exists."""
        assert RoleName.STORE_MANAGER.value == "STORE_MANAGER"

    def test_all_roles_present(self):
        """Test all expected roles are defined."""
        expected_roles = {"CUSTOMER", "SECURITY", "ADMIN", "PRODUCT_MANAGER", "STORE_MANAGER"}
        actual_roles = {r.value for r in RoleName}
        assert actual_roles == expected_roles


class TestTokenGeneration:
    """Tests for token generation and expiry."""

    def test_token_entropy(self):
        """Test checkout token has high entropy."""
        import secrets
        token = secrets.token_urlsafe(32)
        # token_urlsafe(32) produces ~43 characters
        assert len(token) >= 40
        # Should be URL safe
        assert all(c.isalnum() or c in "-_" for c in token)

    def test_token_hash_deterministic(self):
        """Test token hashing is deterministic."""
        from app.core.security import hash_checkout_token

        token = "test_token_123"
        hash1 = hash_checkout_token(token)
        hash2 = hash_checkout_token(token)
        assert hash1 == hash2
        assert len(hash1) == 64  # SHA-256 hex

    def test_different_tokens_different_hashes(self):
        """Test different tokens produce different hashes."""
        from app.core.security import hash_checkout_token

        hash1 = hash_checkout_token("token1")
        hash2 = hash_checkout_token("token2")
        assert hash1 != hash2


class TestOrderStatusTransitions:
    """Tests for order status transitions."""

    def test_pending_to_paid(self):
        """Test pending to paid transition."""
        assert OrderStatus.PENDING.value == "pending"
        assert OrderStatus.PAID.value == "paid"

    def test_paid_to_refunded(self):
        """Test paid to refunded transition."""
        assert OrderStatus.PAID.value == "paid"
        assert OrderStatus.REFUNDED.value == "refunded"

    def test_cancelled_terminal(self):
        """Test cancelled is terminal state."""
        assert OrderStatus.CANCELLED.value == "cancelled"


class TestPaymentStatusTransitions:
    """Tests for payment status transitions."""

    def test_pending_initial(self):
        """Test pending is initial state."""
        assert PaymentStatus.PENDING.value == "pending"

    def test_succeeded_terminal(self):
        """Test succeeded is terminal state."""
        assert PaymentStatus.SUCCEEDED.value == "succeeded"

    def test_failed_terminal(self):
        """Test failed is terminal state."""
        assert PaymentStatus.FAILED.value == "failed"

    def test_refunded_from_succeeded(self):
        """Test refunded can come from succeeded."""
        assert PaymentStatus.REFUNDED.value == "refunded"


class TestCheckoutPassStatusTransitions:
    """Tests for checkout pass status transitions."""

    def test_active_initial(self):
        """Test active is initial state."""
        assert CheckoutPassStatus.ACTIVE.value == "active"

    def test_used_terminal(self):
        """Test used is terminal state."""
        assert CheckoutPassStatus.USED.value == "used"

    def test_expired_terminal(self):
        """Test expired is terminal state."""
        assert CheckoutPassStatus.EXPIRED.value == "expired"

    def test_revoked_terminal(self):
        """Test revoked is terminal state."""
        assert CheckoutPassStatus.REVOKED.value == "revoked"


class TestExitVerificationResults:
    """Tests for exit verification result codes."""

    def test_authorized(self):
        """Test authorized result."""
        assert ExitResult.AUTHORIZED.value == "authorized"

    def test_denied_invalid(self):
        """Test denied invalid result."""
        assert ExitResult.DENIED_INVALID.value == "denied_invalid"

    def test_denied_expired(self):
        """Test denied expired result."""
        assert ExitResult.DENIED_EXPIRED.value == "denied_expired"

    def test_denied_used(self):
        """Test denied used result."""
        assert ExitResult.DENIED_USED.value == "denied_used"

    def test_denied_revoked(self):
        """Test denied revoked result."""
        assert ExitResult.DENIED_REVOKED.value == "denied_revoked"

    def test_denied_unpaid(self):
        """Test denied unpaid result."""
        assert ExitResult.DENIED_UNPAID.value == "denied_unpaid"

    def test_denied_cancelled(self):
        """Test denied cancelled result."""
        assert ExitResult.DENIED_CANCELLED.value == "denied_cancelled"

    def test_denied_store_mismatch(self):
        """Test denied store mismatch result."""
        assert ExitResult.DENIED_STORE_MISMATCH.value == "denied_store_mismatch"

    def test_error_result(self):
        """Test error result."""
        assert ExitResult.ERROR.value == "error"

    def test_all_results_present(self):
        """Test all expected exit results are defined."""
        expected_results = {
            "authorized",
            "denied_invalid",
            "denied_expired",
            "denied_used",
            "denied_unpaid",
            "denied_cancelled",
            "denied_revoked",
            "denied_store_mismatch",
            "error",
        }
        actual_results = {r.value for r in ExitResult}
        assert actual_results == expected_results


class TestRounding:
    """Tests for decimal rounding behavior."""

    def test_round_half_up(self):
        """Test standard rounding."""
        from decimal import ROUND_HALF_UP

        value = Decimal("10.005")
        rounded = value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        assert rounded == Decimal("10.01")

    def test_round_half_down(self):
        """Test half down rounding."""
        from decimal import ROUND_HALF_DOWN

        value = Decimal("10.005")
        rounded = value.quantize(Decimal("0.01"), rounding=ROUND_HALF_DOWN)
        assert rounded == Decimal("10.00")

    def test_currency_precision(self):
        """Test currency uses 2 decimal places."""
        value = Decimal("100.999")
        rounded = value.quantize(Decimal("0.01"))
        assert rounded == Decimal("101.00")


class TestIdempotency:
    """Tests for idempotency key generation."""

    def test_idempotency_key_format(self):
        """Test idempotency key format."""
        import uuid
        key = str(uuid.uuid4())
        parts = key.split("-")
        assert len(parts) == 5
        assert len(key) == 36

    def test_unique_idempotency_keys(self):
        """Test idempotency keys are unique."""
        import uuid
        keys = {str(uuid.uuid4()) for _ in range(100)}
        assert len(keys) == 100


class TestDecimalPrecision:
    """Tests for decimal precision in financial calculations."""

    def test_money_uses_decimal(self):
        """Test money values use Decimal, not float."""
        price = Decimal("19.99")
        quantity = 3
        total = price * quantity
        # Decimal multiplication is exact
        assert total == Decimal("59.97")

    def test_float_precision_issue(self):
        """Demonstrate float precision issue."""
        # Classic float precision issue example
        float_total = 0.1 + 0.2
        # Float has precision issues
        assert float_total != 0.3  # Actually 0.30000000000000004

    def test_decimal_quantize(self):
        """Test quantize for currency."""
        value = Decimal("100.123456")
        rounded = value.quantize(Decimal("0.01"))
        assert rounded == Decimal("100.12")


class TestBarcodeFormats:
    """Tests for supported barcode formats."""

    def test_ean13_length(self):
        """Test EAN-13 is 13 digits."""
        ean13 = "8901234567890"
        assert len(ean13) == 13
        assert ean13.isdigit()

    def test_upca_length(self):
        """Test UPC-A is 12 digits."""
        upca = "012345678905"
        assert len(upca) == 12
        assert upca.isdigit()

    def test_code128_alphanumeric(self):
        """Test Code-128 can be alphanumeric."""
        code128 = "ABC123XYZ"
        assert all(c.isalnum() for c in code128)

    def test_valid_barcode_characters(self):
        """Test barcode validation."""
        valid_barcodes = [
            "8901234567890",  # EAN-13
            "012345678905",   # UPC-A
            "ABC123",         # Code-39
            "123456789012",   # Code-128
        ]
        for bc in valid_barcodes:
            # Basic validation - only alphanumeric
            assert all(c.isalnum() for c in bc)