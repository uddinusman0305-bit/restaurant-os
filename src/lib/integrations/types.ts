/**
 * Provider-independent integration interfaces.
 * NOTHING here is connected or tested yet — see docs/INTEGRATIONS.md for
 * what approval/credentials each provider requires. The app must remain
 * fully usable with every integration disabled (manual payment recording).
 */
export interface PaymentProvider {
  readonly key: "jazzcash" | "easypaisa" | "raast" | "manual";
  isConfigured(): boolean;
  /** Create a payment request; returns provider reference + redirect/QR payload. */
  createPayment(input: { amountPaisa: number; orderId: string; customerPhone?: string }):
    Promise<{ reference: string; redirectUrl?: string; qrPayload?: string }>;
  verifyPayment(reference: string): Promise<{ status: "paid" | "pending" | "failed"; amountPaisa: number }>;
}

export interface TaxAuthorityProvider {
  readonly key: "fbr" | "pra" | "srb" | "kpra" | "bra" | "none";
  isConfigured(): boolean;
  /** Submit an invoice; returns authority invoice number/QR when accepted. */
  submitInvoice(input: { orderId: string; totalPaisa: number; taxPaisa: number; issuedAt: string }):
    Promise<{ authorityInvoiceNo: string; qrPayload?: string }>;
}

export interface MessagingProvider {
  readonly key: "whatsapp" | "sms" | "email";
  isConfigured(): boolean;
  sendTemplate(input: { to: string; template: string; params: Record<string, string> }):
    Promise<{ messageId: string }>;
}

/** Manual fallback: staff record cash/JazzCash/Easypaisa received by hand. Always available. */
export const manualPaymentProvider: PaymentProvider = {
  key: "manual",
  isConfigured: () => true,
  async createPayment({ orderId }) { return { reference: `manual:${orderId}` }; },
  async verifyPayment() { throw new Error("Manual payments are verified by staff, not by API"); },
};
