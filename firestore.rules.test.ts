/**
 * Adversarial Security Rules Specification Tests for SAK Glow & Wellness
 * Designed for verification against Firebase Rules Unit Testing.
 */

export interface AdversarialTestCase {
  name: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  authContext: 'unauthenticated' | 'nonAdminUser' | 'unverifiedAdminEmail' | 'verifiedAdmin';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const dirtyDozenTests: AdversarialTestCase[] = [
  {
    name: '01. Unauthenticated visitor cannot read a lead document',
    collectionPath: 'leads/lead_001',
    operation: 'get',
    authContext: 'unauthenticated',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '02. Non-admin signed-in user cannot list leads',
    collectionPath: 'leads',
    operation: 'list',
    authContext: 'nonAdminUser',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '03. Reject lead creation when ageConfirmed is false',
    collectionPath: 'leads/lead_002',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '9876543210',
      city: 'Mumbai',
      state: 'Maharashtra',
      ageConfirmed: false,
      interestType: 'Work From Home Opportunity',
      consent: true,
      leadStatus: 'New',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '04. Reject lead creation when consent is false',
    collectionPath: 'leads/lead_003',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '9876543210',
      city: 'Mumbai',
      state: 'Maharashtra',
      ageConfirmed: true,
      interestType: 'Work From Home Opportunity',
      consent: false,
      leadStatus: 'New',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '05. Reject invalid Indian mobile number starting with 1',
    collectionPath: 'leads/lead_004',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '1234567890',
      city: 'Delhi',
      state: 'Delhi',
      ageConfirmed: true,
      interestType: 'Both',
      consent: true,
      leadStatus: 'New',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '06. Reject status shortcutting on lead creation',
    collectionPath: 'leads/lead_005',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '9876543210',
      city: 'Pune',
      state: 'Maharashtra',
      ageConfirmed: true,
      interestType: 'Product Information',
      consent: true,
      leadStatus: 'Closed',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '07. Reject shadow field injection on lead creation',
    collectionPath: 'leads/lead_006',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '9876543210',
      city: 'Jaipur',
      state: 'Rajasthan',
      ageConfirmed: true,
      interestType: 'Both',
      consent: true,
      leadStatus: 'New',
      shadowFlag: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '08. Reject forged non-server timestamp on lead creation',
    collectionPath: 'leads/lead_007',
    operation: 'create',
    authContext: 'unauthenticated',
    payload: {
      fullName: 'Test Visitor',
      whatsappNumber: '9876543210',
      city: 'Surat',
      state: 'Gujarat',
      ageConfirmed: true,
      interestType: 'Both',
      consent: true,
      leadStatus: 'New',
      submittedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '09. Reject non-admin product write',
    collectionPath: 'products/prod_001',
    operation: 'create',
    authContext: 'nonAdminUser',
    payload: {
      name: 'Unauthorized Product',
      category: 'Skincare',
      shortDescription: 'Attempted unauthorized product creation.',
      fullDescription: 'Full description for unauthorized product.',
      imageUrl: '',
      galleryUrls: [],
      displayOrder: 1,
      isActive: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Reject unverified admin email reading leads (spoof test)',
    collectionPath: 'leads',
    operation: 'list',
    authContext: 'unverifiedAdminEmail',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Reject invalid oversized or malformed document ID',
    collectionPath: `products/${'a'.repeat(150)}`,
    operation: 'create',
    authContext: 'verifiedAdmin',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Reject self-assigned admin escalation',
    collectionPath: 'admins/attacker_uid',
    operation: 'create',
    authContext: 'nonAdminUser',
    payload: {
      email: 'attacker@example.com',
      role: 'admin',
    },
    expected: 'PERMISSION_DENIED',
  },
];
