# Student Request Module - Testing Guide

## Scope
- Student request submission
- Question and Report Issue selection
- Category selection
- Anonymous reporting
- My Requests and request details

## Manual Test Cases

| Test | Expected Result |
|---|---|
| Submit valid request | Request is submitted successfully |
| Submit invalid input | Validation message is displayed |
| Select request type | Correct request type is saved |
| Select category | Selected category is saved |
| Anonymous reporting | Student identity is hidden from staff and club officers |
| My Requests | Only authorized requests are displayed |
| Request details | Correct request information is displayed |
| Unauthorized access | Access is denied |

## Development Validation

- Run npm run lint
- Run npx tsc --noEmit

## Test Environment

Use Firebase Emulators and synthetic student accounts.

## Verification Status

Manual and integration test results must be recorded after execution.
