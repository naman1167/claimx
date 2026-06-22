# ClaimX — Frontend Deep Context

## Stack
- **React 18** + **Vite** (build tool)
- **Tailwind CSS** (utility-first styling) + custom design system in `index.css`
- **Framer Motion** (animations)
- **React Router DOM v6** (routing)
- **Axios** (HTTP client with JWT auto-refresh interceptor)
- **Recharts** (charts in Admin dashboard)
- **Lucide React** (icons)
- Runs on port **3001** in dev (`npm run dev`), port **3000** in Docker

## Directory Structure

```
frontend/src/
├── App.jsx                 # All routes defined here (see ROUTING below)
├── main.jsx                # React root, imports BrowserRouter, index.css
├── index.css               # MASSIVE design system — all CSS custom properties, utility classes, component styles
│
├── pages/
│   ├── Landing.jsx         # Public landing page (hero, features, CTA)
│   ├── ClaimDetail.jsx     # SHARED claim detail page — shows claim info + officer review workflow + approve/reject modals
│   ├── Settings.jsx        # User settings (profile update)
│   │
│   ├── auth/
│   │   ├── Login.jsx       # Email + password login form
│   │   └── Register.jsx    # Multi-step: Step 1 = choose role (Customer/Officer), Step 2 = fill details
│   │
│   ├── customer/
│   │   ├── CustomerDashboard.jsx  # Stats (total claims, pending, approved, total amount) + recent claims table
│   │   ├── ClaimsList.jsx         # Full claims table with status badges
│   │   └── SubmitClaim.jsx        # 3-step form: Step 1 = claim type + amount, Step 2 = incident details, Step 3 = document upload
│   │
│   ├── officer/
│   │   └── OfficerDashboard.jsx   # Claims queue table with status filter tabs + advance buttons + View links
│   │
│   └── admin/
│       ├── AdminDashboard.jsx     # Stats cards + pie chart (claims by status) + bar chart (monthly) + activity feed
│       ├── ManageUsers.jsx        # Users table with role badges, active/inactive toggle
│       └── ManageOfficers.jsx     # Officers management, create officer form
│
├── components/
│   ├── layout/
│   │   ├── AppLayout.jsx          # Sidebar + Topbar + Outlet (main content area)
│   │   ├── Sidebar.jsx            # Navigation sidebar — role-aware menu items
│   │   └── Topbar.jsx             # Top bar with user avatar, initials, logout
│   │
│   └── common/
│       ├── ProtectedRoute.jsx     # Role-based route guard — checks if user has required role, redirects if not
│       ├── StatCard.jsx           # Reusable stat card (icon, label, value, trend)
│       ├── StatusBadge.jsx        # Colored status badge component
│       ├── PageHeader.jsx         # Page title + breadcrumb
│       ├── LoadingSpinner.jsx     # Loading animation
│       └── ProgressTracker.jsx    # Visual step tracker for claim journey (Submitted → Review → Verification → Analysis → Decision → Settled)
│
├── context/
│   └── AuthContext.jsx            # React Context for auth state management:
│                                  #   - user object (id, email, name, role)
│                                  #   - login(email, password) → stores tokens in localStorage
│                                  #   - logout() → clears tokens, revokes refresh
│                                  #   - register(data) → creates account
│                                  #   - isAdmin() → checks if role.name === 'ADMIN'
│                                  #   - isOfficer() → checks if role.name === 'CLAIMS_OFFICER'
│                                  #   - isCustomer() → checks if role.name === 'CUSTOMER'
│                                  #   - loading state for initial auth check
│
├── hooks/
│   └── useClaims.js               # Custom hooks:
│                                  #   - useMyClaims(page) → customer's own claims
│                                  #   - useAllClaims({status, page, page_size}) → all claims (officer/admin)
│                                  #   - useClaimDetail(id) → single claim with all nested data
│                                  #   Returns: { data, loading, error, refresh }
│
├── services/
│   └── api.js                     # Axios instance + interceptors + API modules (SEE BELOW)
│
└── utils/
    ├── animations.js              # Framer Motion variants: fadeIn, slideUp, staggerContainer, staggerItem, pageTransition
    └── helpers.js                 # formatCurrency(), formatDate(), getStatusColor(), getClaimTypeLabel()
```

## ROUTING (App.jsx)

```
PUBLIC ROUTES (no auth needed):
  /                    → Landing.jsx
  /login               → Login.jsx
  /register            → Register.jsx

CUSTOMER ROUTES (role: CUSTOMER):
  /dashboard           → CustomerDashboard.jsx
  /claims              → ClaimsList.jsx
  /claims/new          → SubmitClaim.jsx
  /claims/:id          → ClaimDetail.jsx
  /settings            → Settings.jsx

OFFICER ROUTES (role: CLAIMS_OFFICER):
  /officer             → OfficerDashboard.jsx
  /officer/claims      → OfficerDashboard.jsx
  /officer/claims/:id  → ClaimDetail.jsx
  /settings            → Settings.jsx

ADMIN ROUTES (role: ADMIN):
  /admin               → AdminDashboard.jsx
  /admin/claims        → OfficerDashboard.jsx (reused)
  /admin/claims/:id    → ClaimDetail.jsx
  /admin/users         → ManageUsers.jsx
  /admin/officers      → ManageOfficers.jsx
  /settings            → Settings.jsx

FALLBACK:
  *                    → Redirect to /
```

**IMPORTANT ROUTING DETAIL:** OfficerDashboard is REUSED by both officer and admin routes. The "View" link in OfficerDashboard uses `getClaimPath(claimId, isAdmin())` helper to generate role-aware paths:
- Officer → `/officer/claims/:id`
- Admin → `/admin/claims/:id`

## API Client (services/api.js)

Axios instance with:
1. **Request interceptor**: Attaches `Authorization: Bearer <token>` from localStorage
2. **Response interceptor**: On 401 → auto-refreshes token using refresh_token → retries request. If refresh fails → clears localStorage → redirects to `/login`

### API Modules:

```javascript
authApi.register(data)          // POST /auth/register
authApi.login(data)             // POST /auth/login {email, password}
authApi.logout(refreshToken)    // POST /auth/logout
authApi.me()                    // GET /auth/me

claimsApi.myClaims(page)        // GET /claims/my
claimsApi.allClaims(params)     // GET /claims  {status, page, page_size}
claimsApi.getById(id)           // GET /claims/:id
claimsApi.create(data)          // POST /claims
claimsApi.updateStatus(id, status, reason)  // PUT /claims/:id/status
claimsApi.approve(id, amount, reason)       // PUT /claims/:id/approve
claimsApi.reject(id, reason)                // PUT /claims/:id/reject
claimsApi.assign(id, officerId)             // PUT /claims/:id/assign
claimsApi.history(id)                       // GET /claims/:id/history

documentsApi.upload(claimId, file, type)    // POST /claims/:id/documents (FormData)
documentsApi.list(claimId)                  // GET /claims/:id/documents
documentsApi.downloadUrl(docId)             // Returns URL string

notesApi.add(claimId, data)     // POST /claims/:id/notes
notesApi.list(claimId)          // GET /claims/:id/notes

usersApi.list(page)             // GET /users
usersApi.officers(page)         // GET /users/officers
usersApi.getById(id)            // GET /users/:id
usersApi.update(id, data)       // PUT /users/:id
usersApi.createOfficer(data)    // POST /users/officers
usersApi.deactivate(id)         // DELETE /users/:id

adminApi.stats()                // GET /admin/stats
adminApi.activity(limit)        // GET /admin/activity
```

## ClaimDetail.jsx — Most Complex Page

This page is SHARED across all 3 roles and displays differently based on role:

### For Customers:
- Claim info (type, amount, status, dates)
- Claim journey progress tracker
- Incident description
- Uploaded documents list

### For Officers/Admins:
All of the above PLUS:
- **Claimant Info section** (customer name, email, phone)
- **Review Workflow** with 4 interactive steps:
  1. **Start Review** (button to move SUBMITTED → UNDER_REVIEW)
  2. **Verify Documents** (button to move UNDER_REVIEW → DOCUMENT_VERIFICATION)
  3. **Fraud Analysis** (button to move DOCUMENT_VERIFICATION → FRAUD_ANALYSIS)
  4. **Final Decision** (Approve modal with settlement amount input, OR Reject modal with reason textarea)
- Each step is a `ReviewStepCard` component that shows green checkmark when done, blue pulse when active, gray when pending
- Internal notes section
- Fraud risk badge + triggered rules display

### Terminal States:
- APPROVED → Green success banner with approved amount
- REJECTED → Red banner with rejection reason

## OfficerDashboard.jsx — Claims Queue

- Status filter tabs: All, Submitted, In Review, Verification, Analysis, Approved, Rejected
- Table columns: Claim #, Type, Amount, Status, Submitted date, Actions
- Actions per row:
  - **View** link (goes to ClaimDetail)
  - **Advance** button (if not at terminal status) — one-click status progression
- Uses `NEXT_STATUS` mapping: `{SUBMITTED: 'UNDER_REVIEW', UNDER_REVIEW: 'DOCUMENT_VERIFICATION', DOCUMENT_VERIFICATION: 'FRAUD_ANALYSIS', FRAUD_ANALYSIS: null}`

## Styling System (index.css)

The CSS file is ~13KB and contains:
- CSS custom properties (variables) for colors, spacing, typography
- `--color-primary-*` (blue shades 50-900)
- `--color-surface-*` (gray shades)
- `--color-success-*`, `--color-warning-*`, `--color-danger-*`
- Pre-built utility classes that mirror Tailwind patterns
- Component-specific styles

## Key Packages (package.json)

```json
{
  "react": "^18.x",
  "react-dom": "^18.x",
  "react-router-dom": "^6.x",
  "axios": "^1.x",
  "framer-motion": "^11.x",
  "recharts": "^2.x",
  "lucide-react": "^0.x",
  "tailwindcss": "^3.x"
}
```

## Vite Config

```javascript
// vite.config.js
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

The dev server proxies `/api` requests to the backend on port 8000.

## Important Frontend Patterns

1. **All pages use `motion.div` from Framer Motion** for page enter animations
2. **Loading states** use `LoadingSpinner` component
3. **Error handling** shows toast-style error messages
4. **Role-based rendering** uses `isAdmin()`, `isOfficer()`, `isCustomer()` from AuthContext
5. **Data fetching** uses custom hooks that return `{data, loading, error, refresh}`
6. **Token storage** in `localStorage`: `access_token`, `refresh_token`
7. **User data** stored in localStorage as `user` (JSON stringified)
