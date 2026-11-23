# TC-1.3-02: The password can be shown and hidden with the eye icon

| Field | Value |
|---|---|
| **ID** | TC-1.3-02 |
| **Title** | The password can be shown and hidden with the eye icon |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Sign in** |
| **Test data** | Password `Marta2202` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type the password | Dots are shown; an eye icon and **Show** sit on the right of the field |
| 2 | Tap **Show** | The password reads `Marta2202`; the icon is a crossed-out eye and the text is **Hide** |
| 3 | Tap **Hide** | Dots again; the eye icon and **Show** are back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
