# Security Specification — SAK Glow & Wellness

## 1. Data Invariants
1. **Adult-Only Business Opportunity & Consent Integrity**: No lead record may exist without `consent == true`, a valid 10-digit Indian mobile number (`^[6-9][0-9]{9}$`), initial `status == 'New'` on creation, and `ageConfirmed == true` whenever `interest` involves the business opportunity.
2. **PII Isolation**: Visitor personal information (`leads` collection containing phone numbers, emails, cities, states, and messages) must NEVER be readable, listable, updatable, or deletable by unauthenticated visitors or non-admin authenticated accounts.
3. **Immutable Lead Submission Metadata**: `createdAt` on `leads`, `products`, and `gallery` is locked to `request.time` at creation and immutable on subsequent updates.
4. **Admin-Only Catalog & Media Mutation**: Only verified admins (`request.auth.token.email_verified == true` matching authorized admin email or `/admins/{uid}`) may create, update, or delete `products`, `gallery`, and `siteSettings`.
5. **Path & Payload Volumetric Bounds**: All document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string field enforces explicit `.size()` upper bounds, and array fields (`galleryUrls`, `galleryStoragePaths`) enforce `.size() <= 8`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Lead Read**: `getDoc(doc(db, 'leads', 'lead_1'))` as anonymous user -> `PERMISSION_DENIED`.
2. **Non-Admin Lead List**: `getDocs(collection(db, 'leads'))` as non-admin signed-in user -> `PERMISSION_DENIED`.
3. **Underage Business Opportunity Lead Bypass**: Creating a business opportunity lead with `ageConfirmed: false` -> `PERMISSION_DENIED`.
4. **Consent Bypass**: Creating a lead with `consent: false` -> `PERMISSION_DENIED`.
5. **Invalid Indian Mobile Number**: Creating a lead with `phone: '1234567890'` (does not start with 6-9) -> `PERMISSION_DENIED`.
6. **Status Shortcutting on Create**: Creating a lead with `status: 'Converted'` instead of `'New'` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Lead**: Creating a lead with an extra key `shadowFlag: true` -> `PERMISSION_DENIED`.
8. **Forged Timestamp on Lead**: Creating a lead with a client-supplied past Date instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
9. **Public Product Mutation**: Unauthenticated or non-admin user attempting `setDoc` on `/products/prod_1` -> `PERMISSION_DENIED`.
10. **Email Spoofing Admin Bypass**: Signed-in user with admin email where `email_verified == false` attempting to list `leads` -> `PERMISSION_DENIED`.
11. **ID Poisoning Attack**: Attempting `create` with a 150-char invalid document ID -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Escalation**: Non-admin user writing `/admins/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
