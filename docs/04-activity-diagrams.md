# Activity Diagrams

## QuickCart — Smart Scan & Go Checkout System

---

## 4.1 Scan-to-Exit Workflow (End-to-End)

```mermaid
flowchart TD
    %% Customer Journey
    Start([Customer Opens App]) --> Auth{Authenticated?}
    Auth -->|No| Login[Login/Register]
    Login --> Auth
    Auth -->|Yes| StoreSel{Store Selected?}
    StoreSel -->|No| SelectStore[Select Store]
    SelectStore --> StoreSel
    StoreSel -->|Yes| Browse[Browse Catalog / Scan Barcode]
    
    Browse --> Scan{Scan Barcode}
    Scan -->|Camera| Camera[Open Camera]
    Scan -->|Manual| ManualEntry[Enter Barcode]
    Camera --> BarcodeLookup[Backend: Lookup Product]
    ManualEntry --> BarcodeLookup
    
    BarcodeLookup --> Found{Product Found?}
    Found -->|No| NotFound[Show Not Found]
    NotFound --> Browse
    Found -->|Yes| ProductModal[Show Product Details]
    
    ProductModal --> AddToCart{Add to Cart?}
    AddToCart -->|Yes| CartAdd[Backend: Add/Update Cart Item]
    AddToCart -->|No| Browse
    CartAdd --> CartRecalc[Backend: Recalculate Totals]
    CartRecalc --> Browse
    
    Browse --> Checkout{Proceed to Checkout?}
    Checkout -->|Yes| ValidateCart[Backend: Validate Cart Items]
    ValidateCart --> Valid{All Valid?}
    Valid -->|No| CartError[Show Errors: Price Changed / Out of Stock]
    CartError --> Browse
    Valid -->|Yes| CreateOrder[Create Order PENDING]
    CreateOrder --> Payment[Payment Screen]
    
    Payment --> PayMethod{DEMO or Real?}
    PayMethod -->|DEMO| DemoPay[Simulate Payment]
    PayMethod -->|Real| RealPay[Redirect to Provider]
    
    DemoPay --> DemoResult{Success?}
    DemoResult -->|Yes| PaymentSuccess
    DemoResult -->|No| PaymentFailed[Show Failure, Allow Retry]
    PaymentFailed --> Payment
    
    RealPay --> ProviderCallback[Provider Webhook/Callback]
    ProviderCallback --> VerifySig{Valid Signature?}
    VerifySig -->|No| LogReject[Log Rejected Webhook]
    VerifySig -->|Yes| CheckIdempotent{Already Processed?}
    CheckIdempotent -->|Yes| LogDuplicate[Log Duplicate]
    CheckIdempotent -->|No| ProcessPayment[Process Payment]
    
    ProcessPayment --> PayStatus{Status?}
    PayStatus -->|SUCCEEDED| PaymentSuccess
    PayStatus -->|FAILED/CANCELLED| PaymentFailed
    PayStatus -->|PENDING| WaitWebhook[Wait for Webhook]
    
    PaymentSuccess --> MarkPaid[Mark Order PAID]
    MarkPaid --> GenInvoice[Generate Invoice]
    GenInvoice --> GenQR[Generate Checkout Pass]
    GenQR --> ShowSuccess[Show Success + QR Pass]
    
    ShowSuccess --> ExitScan[Customer Goes to Exit]
    ExitScan --> StaffScan[Security Scans QR]
    StaffScan --> VerifyExit[Backend: Verify Exit Pass]
    
    VerifyExit --> ExitValid{Valid?}
    ExitValid -->|Yes| AtomicClaim[Atomic: Mark USED + Log Exit]
    AtomicClaim --> AuthResult[Show: AUTHORIZED + Bill Summary]
    ExitValid -->|No| DenyResult[Show: DENIED + Reason]
    
    AuthResult --> End([Exit Complete])
    DenyResult --> Supervisor[Manual Supervisor Override]
    Supervisor --> End
    
    %% Error Handling
    WaitWebhook -.-> Timeout{Timeout?}
    Timeout -->|Yes| PaymentFailed
    Timeout -.->|No| WaitWebhook
```

---

## 4.2 Payment Processing Activity

```mermaid
flowchart TD
    Start([Payment Initiated]) --> CreatePayment[Create Payment Record PENDING]
    CreatePayment --> Provider{Provider Type}
    
    Provider -->|DEMO| DemoFlow[Show Success/Fail Buttons]
    Provider -->|Razorpay/Stripe/PhonePe| RealFlow[Generate Provider Order]
    
    DemoFlow --> UserAction{User Clicks}
    UserAction -->|Success| DemoSuccess[Mark SUCCEEDED]
    UserAction -->|Fail| DemoFail[Mark FAILED]
    
    RealFlow --> Redirect[Redirect to Provider]
    Redirect --> CustomerPays[Customer Completes Payment]
    CustomerPays --> Webhook[Provider Sends Webhook]
    
    Webhook --> ValidateSig[Verify Webhook Signature]
    ValidateSig -->|Invalid| Reject[Reject & Log]
    ValidateSig -->|Valid| CheckIdempotent{Idempotency Key Exists?}
    
    CheckIdempotent -->|Yes| Skip[Skip - Already Processed]
    CheckIdempotent -->|No| Process[Process Payment Event]
    
    Process --> VerifyAmount{Amount Matches?}
    VerifyAmount -->|No| Mismatch[Log Mismatch - Manual Review]
    VerifyAmount -->|Yes| VerifyCurrency{Currency Matches?}
    VerifyCurrency -->|No| Mismatch
    VerifyCurrency -->|Yes| VerifyOrder{Order Reference Matches?}
    VerifyOrder -->|No| Mismatch
    VerifyOrder -->|Yes| UpdateStatus[Update Payment Status]
    
    UpdateStatus --> NewStatus{Status}
    NewStatus -->|SUCCEEDED| OrderPaid[Mark Order PAID]
    NewStatus -->|FAILED| OrderFailed[Order Stays PENDING]
    NewStatus -->|REFUNDED| OrderRefunded[Mark Order REFUNDED]
    
    OrderPaid --> GenInvoice[Generate Invoice]
    GenInvoice --> GenQR[Generate Checkout Pass]
    GenQR --> Notify[Notify Customer]
    
    OrderFailed --> AllowRetry[Allow Payment Retry]
    
    DemoSuccess --> OrderPaid
    DemoFail --> AllowRetry
    Skip --> End([Done])
    Reject --> End
    Mismatch --> Alert[Alert Admin]
    Alert --> End
    Notify --> End
    AllowRetry --> End
```

---

## 4.3 Exit Verification Activity

```mermaid
flowchart TD
    Start([Security Staff Scans QR]) --> ExtractToken[Extract Token from QR/Input]
    ExtractToken --> HashToken[SHA-256 Hash Token]
    HashToken --> LookupPass[Lookup CheckoutPass by Hash]
    
    LookupPass --> PassExists{Pass Found?}
    PassExists -->|No| ResultInvalid[DENIED_INVALID]
    PassExists -->|Yes| CheckStatus{Pass Status}
    
    CheckStatus -->|ACTIVE| CheckExpiry
    CheckStatus -->|USED| ResultUsed[DENIED_USED]
    CheckStatus -->|EXPIRED| ResultExpired[DENIED_EXPIRED]
    CheckStatus -->|REVOKED| ResultRevoked[DENIED_REVOKED]
    
    CheckExpiry --> Expired{Expired?}
    Expired -->|Yes| ResultExpired
    Expired -->|No| CheckOrder
    
    CheckOrder --> OrderStatus{Order Status}
    OrderStatus -->|PAID| CheckStore
    OrderStatus -->|PENDING| ResultUnpaid[DENIED_UNPAID]
    OrderStatus -->|CANCELLED| ResultCancelled[DENIED_CANCELLED]
    OrderStatus -->|REFUNDED| ResultCancelled
    OrderStatus -->|PARTIALLY_REFUNDED| ResultCancelled
    OrderStatus -->|EXPIRED| ResultUnpaid
    
    CheckStore --> StoreMatch{Store Matches?}
    StoreMatch -->|No| ResultStoreMismatch[DENIED_STORE_MISMATCH]
    StoreMatch -->|Yes| AtomicClaim
    
    AtomicClaim --> DBTransaction[BEGIN TRANSACTION]
    DBTransaction --> RecheckPass{Pass Still ACTIVE?}
    RecheckPass -->|No| Rollback[ROLLBACK - DENIED_USED]
    RecheckPass -->|Yes| UpdatePass[UPDATE pass: USED, used_at, used_by]
    UpdatePass --> InsertLog[INSERT ExitLog: AUTHORIZED]
    InsertLog --> Commit[COMMIT]
    Commit --> ResultAuth[AUTHORIZED]
    
    Rollback --> ResultUsed
    
    %% All results converge
    ResultAuth --> ShowSuccess[Show: ✅ Authorized + Bill Summary]
    ResultInvalid --> ShowDeny[Show: ❌ Denied - Invalid Token]
    ResultUsed --> ShowDeny[Show: ❌ Denied - Already Used]
    ResultExpired --> ShowDeny[Show: ❌ Denied - Expired]
    ResultRevoked --> ShowDeny[Show: ❌ Denied - Revoked]
    ResultUnpaid --> ShowDeny[Show: ❌ Denied - Payment Not Complete]
    ResultCancelled --> ShowDeny[Show: ❌ Denied - Order Cancelled/Refunded]
    ResultStoreMismatch --> ShowDeny[Show: ❌ Denied - Wrong Store]
    
    ShowSuccess --> End([Verification Complete])
    ShowDeny --> End
```

---

## 4.4 Cart Management Activity

```mermaid
flowchart TD
    Start([Cart Operation]) --> OpType{Operation Type}
    
    OpType -->|Add Item| AddItem[Validate: product exists, available, store match]
    OpType -->|Update Qty| UpdateQty[Validate: qty > 0, <= stock]
    OpType -->|Remove Item| RemoveItem[Delete cart item]
    
    AddItem --> ItemValid{Valid?}
    ItemValid -->|No| AddError[Return Error]
    ItemValid -->|Yes| UpsertItem[Upsert CartItem]
    
    UpdateQty --> QtyValid{Valid?}
    QtyValid -->|No| QtyError[Return Error]
    QtyValid -->|Yes| UpdateItem[Update CartItem quantity]
    
    RemoveItem --> DeleteItem[Delete CartItem]
    
    UpsertItem --> Recalc[Recalculate Cart Totals]
    UpdateItem --> Recalc
    DeleteItem --> Recalc
    
    Recalc --> ForEachItem[For Each Item:]
    ForEachItem --> GetPrice[Get StoreProduct.current_price]
    GetPrice --> GetDiscount[Get StoreProduct.discount_percentage]
    GetDiscount --> CalcLine[line_total = price * qty * (1 - discount)]
    CalcLine --> CalcTax[tax = line_total * tax_rate]
    CalcTax --> NextItem{More Items?}
    NextItem -->|Yes| ForEachItem
    NextItem -->|No| SumTotals[subtotal = Σline_total]
    SumTotals --> SumDiscount[discount_total = Σ(item_price * discount)]
    SumDiscount --> SumTax[tax_total = Σtax]
    SumTax --> GrandTotal[total = subtotal - discount_total + tax_total]
    GrandTotal --> ReturnCart[Return Updated Cart]
    
    AddError --> End([Error Response])
    QtyError --> End
    ReturnCart --> End
```

---

## 4.5 Order Creation Activity

```mermaid
flowchart TD
    Start([Checkout Requested]) --> GetCart[Get Customer's Active Cart]
    GetCart --> CartEmpty{Cart Empty?}
    CartEmpty -->|Yes| ErrorEmpty[Error: Cart Empty]
    CartEmpty -->|No| ValidateItems[Validate Each Cart Item]
    
    ValidateItems --> ForEachItem[For Each Cart Item:]
    ForEachItem --> CheckProduct[Product Active?]
    CheckProduct --> CheckStock[Stock Available?]
    CheckStock --> CheckPrice[Price Changed?]
    CheckPrice --> NextItem{More Items?}
    NextItem -->|Yes| ForEachItem
    NextItem -->|No| AllValid{All Valid?}
    
    AllValid -->|No| ErrorInvalid[Error: Items Invalid]
    AllValid -->|Yes| CheckIdempotent{Idempotency Key Provided?}
    CheckIdempotent -->|Yes| CheckDuplicate{Key Exists?}
    CheckDuplicate -->|Yes| ReturnExisting[Return Existing Order]
    CheckDuplicate -->|No| CreateOrder
    CheckIdempotent -->|No| CreateOrder
    
    CreateOrder --> GenOrderNum[Generate Order Number]
    GenOrderNum --> CreateOrderRec[Create Order PENDING]
    CreateOrderRec --> SnapshotItems[Snapshot Items to OrderItems]
    
    SnapshotItems --> ForEachSnapshot[For Each Cart Item:]
    ForEachSnapshot --> CopyFields[Copy: name, SKU, barcode, unit, brand, category, tax_category]
    CopyFields --> CopyPricing[Copy: unit_price, compare_at_price, discount_per_item]
    CopyPricing --> CopyQty[Copy: quantity]
    CopyQty --> CalcLineTotals[Calculate: tax_rate, tax_amount, line_total]
    CalcLineTotals --> NextSnapshot{More?}
    NextSnapshot -->|Yes| ForEachSnapshot
    NextSnapshot -->|No| CalcOrderTotals[Calculate Order Totals]
    CalcOrderTotals --> ReserveStock{Track Inventory?}
    
    ReserveStock -->|Yes| Reserve[Reserve Stock / Decrement Available]
    ReserveStock -->|No| SaveOrder
    Reserve --> SaveOrder[Save Order + Items]
    SaveOrder --> CreatePayment[Create Payment Record]
    CreatePayment --> ReturnOrder[Return Order + Payment Info]
    
    ErrorEmpty --> End([Error])
    ErrorInvalid --> End
    ReturnExisting --> End
    ReturnOrder --> End
```

---

## 4.6 QR Pass Lifecycle Activity

```mermaid
stateDiagram-v2
    [*] --> CREATING: Payment SUCCEEDED
    CREATING --> ACTIVE: Token generated, hashed, stored
    ACTIVE --> USED: Exit verified (atomic claim)
    ACTIVE --> EXPIRED: expiry_at reached
    ACTIVE --> REVOKED: Admin/staff revocation
    USED --> [*]: Terminal state
    EXPIRED --> REISSUE_ELIGIBLE: Order PAID, not USED, not CANCELLED
    REISSUE_ELIGIBLE --> CREATING: Reissue requested
    REVOKED --> [*]: Terminal state
    
    note right of ACTIVE
        Valid for exit verification
        Single-use enforced by atomic DB claim
        Expiry configurable (default 24h)
    end note
    
    note right of USED
        ExitLog created with AUTHORIZED
        used_at, used_by_staff_id recorded
        Cannot be reused
    end note
    
    note right of EXPIRED
        Auto-transition via scheduled job
        Or checked at verification time
        Reissue possible if order still valid
    end note
    
    note right of REVOKED
        Manual action by staff/admin
        Reason recorded
        Immediate invalidation
    end note
```

---

*Document Version: 1.0*  
*Last Updated: 2026-10-19*  
*Project: QuickCart — Smart Scan & Go*