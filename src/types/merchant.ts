/** A firm's payment (merchant) application with Credo, and the platform's review of it. */

export type MerchantStatus =
  | "PENDING"
  | "UNDER_REVIEW"
  | "KYC_REQUIRED"
  | "REJECTED"
  | "APPROVED"
  | "SANDBOX"
  | "PRODUCTION";

export type KycDocumentType =
  | "CAC_CERTIFICATE"
  | "DIRECTOR_ID"
  | "PROOF_OF_ADDRESS"
  | "OTHER";

export type FirmMerchantAction =
  | "UPDATE_BUSINESS_INFO"
  | "UPLOAD_KYC_DOCUMENT"
  | "DELETE_KYC_DOCUMENT"
  | "SUBMIT_FOR_REVIEW"
  | "UPDATE_SETTLEMENT"
  | "CANCEL_SETTLEMENT_CHANGE";

export type PlatformMerchantAction =
  | "APPROVE"
  | "REJECT"
  | "RECORD_SETTLEMENT_REF"
  | "ACTIVATE_SANDBOX"
  | "PROMOTE_PRODUCTION"
  | "APPROVE_SETTLEMENT_CHANGE"
  | "REJECT_SETTLEMENT_CHANGE";

export type MerchantAction = FirmMerchantAction | PlatformMerchantAction;

export interface KycDocument {
  id: string;
  documentType: KycDocumentType;
  documentTypeLabel: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface KycDocumentTypeInfo {
  documentType: KycDocumentType;
  label: string;
  required: boolean;
}

export type SettlementChangeStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface SettlementChange {
  id: string;
  orgId: string;
  merchantId: string;
  businessName: string | null;
  status: SettlementChangeStatus;
  settlementBankName: string | null;
  settlementAccountNumber: string | null;
  settlementAccountName: string | null;
  settlementBankCode: string | null;
  previousSettlementBankName: string | null;
  previousSettlementAccountNumber: string | null;
  previousSettlementAccountName: string | null;
  previousSettlementBankCode: string | null;
  requestedBy: string | null;
  requestedAt: string;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
  previousSettlementRef?: string | null;
  newSettlementRef?: string | null;
}

export interface Merchant {
  id: string;
  orgId: string;
  environment: string;
  providerName: string;
  businessName: string | null;
  businessRegistrationNumber: string | null;
  businessType: string | null;
  businessAddressLine1: string | null;
  businessAddressLine2: string | null;
  businessCity: string | null;
  businessState: string | null;
  businessPostalCode: string | null;
  businessCountry: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  /** Platform staff only. */
  providerSettlementRef?: string | null;
  /** Platform staff only. */
  webhookRegistrationUrl?: string | null;
  merchantStatus: MerchantStatus;
  statusLabel: string;
  settlementBankName: string | null;
  settlementAccountName: string | null;
  settlementAccountNumber: string | null;
  settlementBankCode: string | null;
  kycSubmittedAt: string | null;
  kycVerifiedAt: string | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  kycDocuments: KycDocument[];
  missingKycDocuments: KycDocumentType[];
  sandboxActivatedAt: string | null;
  productionActivatedAt: string | null;
  createdAt: string;
  settlementChangesRequireApproval: boolean;
  latestSettlementChange: SettlementChange | null;
  availableActions: MerchantAction[];
}

export interface BusinessInfoPayload {
  businessName: string;
  businessRegistrationNumber: string;
  businessType: string;
  businessAddressLine1: string;
  businessAddressLine2?: string;
  businessCity: string;
  businessState: string;
  businessPostalCode?: string;
  businessCountry?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface SettlementPayload {
  settlementBankName: string;
  settlementAccountNumber: string;
  settlementAccountName: string;
  settlementBankCode?: string;
}

export type TrustCollectionStatus = "NONE" | "REQUESTED" | "ACTIVE" | "OFF";

export interface TrustCollectionRequest {
  trustAccountId: string;
  orgId: string;
  accountName: string;
  accountNumber: string;
  currency: string;
  status: TrustCollectionStatus;
  serviceCode: string | null;
  requestedBy: string | null;
  requestedAt: string | null;
  activatedAt: string | null;
}
