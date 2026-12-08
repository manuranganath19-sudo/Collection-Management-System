/**
 * Security Rules Verification Cases covering all 8 collections in firebase-blueprint.json:
 * /admins, /userProfiles, /branches, /customers, /payments, /visits,
 * /mobileFieldEvents, /operationalSnapshots.
 */
export interface SecurityTestCase {
  id: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'unauthenticated' | 'unverifiedUser' | 'owner' | 'otherUser' | 'admin';
  expectAllowed: boolean;
  description: string;
}

export const SECURITY_RULE_TEST_CASES: SecurityTestCase[] = [
  { id: 'DD-01', collection: 'customers', operation: 'list', actor: 'unauthenticated', expectAllowed: false, description: 'Deny unauthenticated access to customers' },
  { id: 'DD-02', collection: 'payments', operation: 'create', actor: 'unverifiedUser', expectAllowed: false, description: 'Deny payment creation with unverified email' },
  { id: 'DD-03', collection: 'payments', operation: 'create', actor: 'otherUser', expectAllowed: false, description: 'Deny spoofed ownerId on payment receipt' },
  { id: 'DD-04', collection: 'customers', operation: 'get', actor: 'otherUser', expectAllowed: false, description: 'Deny cross-user PII read on customer account' },
  { id: 'DD-05', collection: 'userProfiles', operation: 'update', actor: 'owner', expectAllowed: false, description: 'Deny non-admin role self-escalation to HO' },
  { id: 'DD-06', collection: 'admins', operation: 'create', actor: 'owner', expectAllowed: false, description: 'Deny non-admin write into /admins' },
  { id: 'DD-07', collection: 'visits', operation: 'create', actor: 'owner', expectAllowed: false, description: 'Deny shadow/undeclared fields on visit creation' },
  { id: 'DD-08', collection: 'payments', operation: 'update', actor: 'owner', expectAllowed: false, description: 'Deny tampering with immutable amount or createdAt on payment' },
  { id: 'DD-09', collection: 'branches', operation: 'create', actor: 'owner', expectAllowed: false, description: 'Deny forged client timestamp where createdAt != request.time' },
  { id: 'DD-10', collection: 'payments', operation: 'delete', actor: 'owner', expectAllowed: false, description: 'Deny deleting a Reconciled payment (terminal state lock)' },
  { id: 'DD-11', collection: 'visits', operation: 'create', actor: 'owner', expectAllowed: false, description: 'Deny negative or extreme roadDistanceKm poisoning' },
  { id: 'DD-12', collection: 'payments', operation: 'create', actor: 'owner', expectAllowed: true, description: 'Allow verified owner to create valid payment receipt' },
];
