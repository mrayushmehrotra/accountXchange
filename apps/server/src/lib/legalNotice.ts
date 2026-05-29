import { legalNotices, kycRecords, users } from "../db/schema";
import { db } from "../db/init";
import { eq } from "drizzle-orm";

const PLATFORM_NAME = "AccountXchange";
const PLATFORM_CONTACT = "legal@accountxchange.in";
const CYBER_LAW_REFERENCE =
  "Information Technology Act, 2000 (Section 66D - Cheating by Personation by using Computer Resource) and Indian Penal Code Section 420 (Cheating and dishonestly inducing delivery of property)";

type GenerateNoticeArgs = {
  transactionId: string;
  buyerId: string;
  sellerId: string;
  listingTitle: string;
  amount: string;
  currency: string;
  buyerIp: string;
  sellerIp: string;
};

/**
 * Generates the plain-text content of the Government-Compliant
 * Digital Asset Transfer Notice. The full text is stored in the DB
 * and can be rendered as a PDF on the frontend.
 */
export async function generateLegalNoticeContent({
  transactionId,
  buyerId,
  sellerId,
  listingTitle,
  amount,
  currency,
  buyerIp,
  sellerIp,
}: GenerateNoticeArgs): Promise<{
  content: string;
  buyerKycSnapshot: Record<string, unknown>;
  sellerKycSnapshot: Record<string, unknown>;
}> {
  // Fetch KYC details of both parties
  const [buyerUser, sellerUser] = await Promise.all([
    db.select().from(users).where(eq(users.id, buyerId)).limit(1),
    db.select().from(users).where(eq(users.id, sellerId)).limit(1),
  ]);
  const [buyerKyc, sellerKyc] = await Promise.all([
    db.select().from(kycRecords).where(eq(kycRecords.userId, buyerId)).limit(1),
    db.select().from(kycRecords).where(eq(kycRecords.userId, sellerId)).limit(1),
  ]);

  const buyer = buyerUser[0];
  const seller = sellerUser[0];
  const bKyc = buyerKyc[0];
  const sKyc = sellerKyc[0];
  const now = new Date().toUTCString();

  const buyerKycSnapshot = {
    fullName: bKyc?.fullName ?? "KYC Pending",
    govIdType: bKyc?.govIdType,
    govIdNumber: bKyc ? `****${bKyc.govIdNumber.slice(-4)}` : "N/A",
    address: bKyc?.address,
    city: bKyc?.city,
    country: bKyc?.country,
    email: buyer?.email,
    phone: buyer?.phoneNumber,
  };
  const sellerKycSnapshot = {
    fullName: sKyc?.fullName ?? "KYC Pending",
    govIdType: sKyc?.govIdType,
    govIdNumber: sKyc ? `****${sKyc.govIdNumber.slice(-4)}` : "N/A",
    address: sKyc?.address,
    city: sKyc?.city,
    country: sKyc?.country,
    email: seller?.email,
    phone: seller?.phoneNumber,
  };

  const content = `
================================================================================
         ${PLATFORM_NAME.toUpperCase()} — DIGITAL GAME ACCOUNT TRANSFER NOTICE
================================================================================

NOTICE DATE       : ${now}
TRANSACTION ID    : ${transactionId}
PLATFORM          : ${PLATFORM_NAME}
CONTACT           : ${PLATFORM_CONTACT}

This document constitutes a legally binding Digital Asset Transfer Agreement
between the BUYER and the SELLER named below, facilitated by ${PLATFORM_NAME}.
Both parties have voluntarily registered on the platform, completed KYC
verification, and agreed to the ${PLATFORM_NAME} Terms of Service and this
Transfer Notice.

────────────────────────────────────────────────────────────────────────────────
SECTION 1 — PARTIES
────────────────────────────────────────────────────────────────────────────────

BUYER (Acquirer):
  Full Name     : ${buyerKycSnapshot.fullName}
  ID Type       : ${buyerKycSnapshot.govIdType?.toUpperCase()}
  ID Number     : ${buyerKycSnapshot.govIdNumber}
  City/Country  : ${buyerKycSnapshot.city}, ${buyerKycSnapshot.country}
  Email         : ${buyerKycSnapshot.email}
  IP Address    : ${buyerIp}

SELLER (Transferor):
  Full Name     : ${sellerKycSnapshot.fullName}
  ID Type       : ${sellerKycSnapshot.govIdType?.toUpperCase()}
  ID Number     : ${sellerKycSnapshot.govIdNumber}
  City/Country  : ${sellerKycSnapshot.city}, ${sellerKycSnapshot.country}
  Email         : ${sellerKycSnapshot.email}
  IP Address    : ${sellerIp}

────────────────────────────────────────────────────────────────────────────────
SECTION 2 — SUBJECT OF TRANSFER
────────────────────────────────────────────────────────────────────────────────

Asset Description : ${listingTitle}
Agreed Value      : ${currency} ${amount}
Escrow Held By    : ${PLATFORM_NAME} (via Razorpay Escrow)

────────────────────────────────────────────────────────────────────────────────
SECTION 3 — TERMS OF TRANSFER
────────────────────────────────────────────────────────────────────────────────

1. The SELLER affirms that they are the sole and lawful owner of the digital
   game account listed above and have the right to transfer it.
2. The SELLER affirms that all recovery options (email, phone) have been
   updated to new credentials that will be handed over to the BUYER, and
   that there are no pending bans, restrictions, or flags on the account.
3. The BUYER agrees that this is a final sale of a digital account and
   acknowledges that the underlying game publisher (Steam, PUBG Corp, etc.)
   may have their own Terms of Service regarding account transfers.
4. ${PLATFORM_NAME} acts solely as a neutral escrow facilitator and is not
   responsible for publisher-side account restrictions that occur after
   the transfer is completed and confirmed by the BUYER.
5. The BUYER shall have a 7-day Warranty Period after confirming receipt of
   credentials. A warranty hold of 10% of the purchase price will be released
   to the SELLER at the end of this period, provided no dispute is raised.

────────────────────────────────────────────────────────────────────────────────
SECTION 4 — LEGAL WARNING AGAINST FRAUD
────────────────────────────────────────────────────────────────────────────────

ANY PARTY THAT ENGAGES IN FRAUDULENT CONDUCT WILL BE SUBJECT TO:

  a) Full disclosure of their verified identity, government-issued ID, and
     contact details to law enforcement agencies without further notice.
  b) Legal prosecution under: ${CYBER_LAW_REFERENCE}.
  c) Permanent ban from ${PLATFORM_NAME} and blacklisting from our partner
     platforms.
  d) Civil recovery action for the full value of the transaction plus damages.

THIS NOTICE IS ELECTRONICALLY SIGNED AND TIMESTAMPED. IT IS ADMISSIBLE AS
EVIDENCE IN A COURT OF LAW UNDER THE INFORMATION TECHNOLOGY ACT, 2000.

────────────────────────────────────────────────────────────────────────────────
SECTION 5 — DIGITAL SIGNATURES
────────────────────────────────────────────────────────────────────────────────

By clicking "I Agree & Sign" on the ${PLATFORM_NAME} platform, both parties
acknowledge that they have read, understood, and accepted all terms above.
Electronic signatures carry the same legal weight as physical signatures
under the IT Act, 2000, Section 5.

  BUYER SIGNATURE   : [ PENDING ]
  SELLER SIGNATURE  : [ PENDING ]

================================================================================
         THIS IS A SYSTEM-GENERATED DOCUMENT — ${PLATFORM_NAME}
================================================================================
`.trim();

  return { content, buyerKycSnapshot, sellerKycSnapshot };
}

/**
 * Persists the legal notice to the database.
 */
export async function createLegalNotice(
  args: GenerateNoticeArgs
): Promise<string> {
  const { content, buyerKycSnapshot, sellerKycSnapshot } =
    await generateLegalNoticeContent(args);

  const [notice] = await db
    .insert(legalNotices)
    .values({
      transactionId: args.transactionId,
      buyerId: args.buyerId,
      sellerId: args.sellerId,
      noticeContent: content,
      buyerKycSnapshot,
      sellerKycSnapshot,
    })
    .returning({ id: legalNotices.id });

  return notice.id;
}
