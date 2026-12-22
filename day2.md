Summary of Fixes (2026-10-19)
Issues Fixed
Issue	Root Cause	Fix
Mobile login fails at http://10.253.167.138:5173	Frontend used absolute URL http://localhost:8000/api/v1 which resolves to phone's localhost	Added Vite proxy (/api → http://localhost:8000) + changed API base to relative /api/v1
CORS error for network IP	Backend didn't allow http://10.253.167.138:5173 origin	Added to BACKEND_CORS_ORIGINS in backend/.env
"Payment Not Found" persists	Same network issue - frontend couldn't reach backend from mobile	Fixed by proxy changes above
Files Modified
frontend/vite.config.ts - Added proxy config, explicit host/port
frontend/src/api/client.ts - Changed API_BASE_URL default to relative /api/v1
backend/.env - Added http://10.253.167.138:5173 to CORS origins
day1.md - Added Oct 19 continuation with detailed test results
CLAUDE.md - Added Session Continuity Log section
Verified End-to-End Flow (via curl through proxy)

✅ Customer login → tokens issued
✅ Product catalog → 8 products
✅ Add to cart → item added
✅ Checkout → order + payment_id returned
✅ Payment status polling → pending → succeeded (with paid_at)
✅ Demo payment success → invoice + checkout_pass created
✅ Order fetch → status=paid
✅ Checkout pass → QR URL + invoice_number
✅ Security staff login → tokens issued
✅ QR verify (first) → AUTHORIZED
✅ QR verify (duplicate) → DENIED_USED (atomic)
✅ Admin login → OK
✅ Product Manager login → OK
✅ Store Manager login → OK
All 5 Roles Working on Both Desktop & Mobile (via network IP proxy)
Customer: customer@quickcart.demo / Root@1234
Security: security@quickcart.demo / Root@1234
Admin: admin@quickcart.demo / Root@1234
Product Manager: pm@quickcart.demo / Root@1234
Store Manager: sm@quickcart.demo / Root@1234
Running Services
Backend: http://localhost:8000 (SQLite) — http://localhost:8000/docs for Swagger
Frontend: http://localhost:5173 / http://10.253.167.138:5173 (Vite with proxy)
The frontend builds successfully with no TypeScript errors. The "Payment Not Found" error was caused by the missing proxy preventing API calls from reaching the backend when accessed via network IP.