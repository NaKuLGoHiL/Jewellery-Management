-- CreateEnum
CREATE TYPE "DesignSource" AS ENUM ('IN_HOUSE', 'CUSTOMER', 'VENDOR', 'TREND');

-- CreateEnum
CREATE TYPE "DesignStage" AS ENUM ('BRIEF', 'CAD', 'RPT', 'FINAL_CAD', 'SAMPLE', 'APPROVED');

-- CreateEnum
CREATE TYPE "AccountNature" AS ENUM ('ASSET', 'LIABILITY', 'INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "AccountKind" AS ENUM ('GENERAL', 'CUSTOMER', 'SUPPLIER', 'KARIGAR', 'CASH', 'BANK', 'TAX', 'EXPENSE', 'INCOME');

-- CreateEnum
CREATE TYPE "CustomerSegment" AS ENUM ('RETAIL', 'HNI', 'CORPORATE', 'DEALER');

-- CreateEnum
CREATE TYPE "VoucherType" AS ENUM ('RECEIPT', 'PAYMENT', 'CONTRA', 'JOURNAL', 'SALE', 'SALE_RETURN', 'PURCHASE', 'PURCHASE_RETURN', 'ISSUE', 'RECEIVE', 'QUOTATION', 'CREDIT_NOTE', 'DEBIT_NOTE', 'EXPENSE', 'STOCK_TRANSFER', 'STOCK_JOURNAL');

-- CreateEnum
CREATE TYPE "VoucherPurpose" AS ENUM ('GENERAL', 'JOB_WORK', 'APPROVAL', 'CONSIGNMENT', 'BRANCH');

-- CreateEnum
CREATE TYPE "VoucherStatus" AS ENUM ('POSTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RawMaterialType" AS ENUM ('METAL', 'DIAMOND', 'GEMSTONE', 'FINDING', 'PACKAGING', 'CONSUMABLE');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'ORDERED');

-- CreateEnum
CREATE TYPE "POStatus" AS ENUM ('DRAFT', 'APPROVED', 'SENT', 'PARTIAL', 'RECEIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "GRNStatus" AS ENUM ('PENDING_QC', 'ACCEPTED', 'PARTIAL', 'REJECTED');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PLANNED', 'MATERIAL_ISSUED', 'IN_PROCESS', 'RECEIVED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InwardStage" AS ENUM ('QC', 'HALLMARKING', 'CERTIFICATION', 'TAGGING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SalesOrderType" AS ENUM ('RETAIL', 'HNI', 'CORPORATE', 'ONLINE');

-- CreateEnum
CREATE TYPE "SalesOrderStatus" AS ENUM ('CONFIRMED', 'IN_PRODUCTION', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RepairStatus" AS ENUM ('RECEIVED', 'SENT_TO_KARIGAR', 'READY', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ExchangeKind" AS ENUM ('OWN_EXCHANGE', 'OWN_BUYBACK', 'OUTSIDE_GOLD');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ItemStatus" ADD VALUE 'ON_APPROVAL';
ALTER TYPE "ItemStatus" ADD VALUE 'RETURNED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "MovementType" ADD VALUE 'PURCHASE';
ALTER TYPE "MovementType" ADD VALUE 'PURCHASE_RETURN';
ALTER TYPE "MovementType" ADD VALUE 'SALE_RETURN';
ALTER TYPE "MovementType" ADD VALUE 'ISSUE';
ALTER TYPE "MovementType" ADD VALUE 'RECEIVE';
ALTER TYPE "MovementType" ADD VALUE 'MODIFY';

-- AlterTable
ALTER TABLE "Design" ADD COLUMN     "approxDiaCts" DECIMAL(10,3),
ADD COLUMN     "approxGoldWt" DECIMAL(10,3),
ADD COLUMN     "cadDesigner" TEXT,
ADD COLUMN     "cadDiaCts" DECIMAL(10,3),
ADD COLUMN     "cadFinishDate" TIMESTAMP(3),
ADD COLUMN     "cadGoldWt" DECIMAL(10,3),
ADD COLUMN     "cadHead" TEXT,
ADD COLUMN     "cadIssueDate" TIMESTAMP(3),
ADD COLUMN     "clientName" TEXT,
ADD COLUMN     "complexity" TEXT,
ADD COLUMN     "designHead" TEXT,
ADD COLUMN     "designLanguage" TEXT,
ADD COLUMN     "enamel" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "findingDetails" TEXT,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "linkingMechanism" TEXT,
ADD COLUMN     "lockingMechanism" TEXT,
ADD COLUMN     "merchandiser" TEXT,
ADD COLUMN     "plating" TEXT,
ADD COLUMN     "projectName" TEXT,
ADD COLUMN     "purity" TEXT,
ADD COLUMN     "referenceNo" TEXT,
ADD COLUMN     "rptApprovalReq" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rptTrialDate" TIMESTAMP(3),
ADD COLUMN     "salesPerson" TEXT,
ADD COLUMN     "sampleDate" TIMESTAMP(3),
ADD COLUMN     "settingTypes" TEXT[],
ADD COLUMN     "sizeSpec" TEXT,
ADD COLUMN     "source" "DesignSource" NOT NULL DEFAULT 'IN_HOUSE',
ADD COLUMN     "specialRemarks" TEXT,
ADD COLUMN     "stage" "DesignStage" NOT NULL DEFAULT 'BRIEF',
ADD COLUMN     "styleNo" TEXT,
ADD COLUMN     "subCategory" TEXT,
ADD COLUMN     "vertical" TEXT;

-- AlterTable
ALTER TABLE "InventoryItem" ADD COLUMN     "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "diamondQuality" TEXT,
ADD COLUMN     "karigarName" TEXT,
ADD COLUMN     "labourCost" DECIMAL(12,2),
ADD COLUMN     "mrp" DECIMAL(12,2),
ADD COLUMN     "owned" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "rfid" TEXT,
ADD COLUMN     "stoneCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
ADD COLUMN     "supplierId" TEXT;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "hsnCode" TEXT NOT NULL DEFAULT '7113';

-- CreateTable
CREATE TABLE "DesignStone" (
    "id" TEXT NOT NULL,
    "designId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'APPROX',
    "stoneType" TEXT NOT NULL DEFAULT 'Round Diamond',
    "shape" TEXT,
    "mmSize" DECIMAL(6,2),
    "pointer" DECIMAL(8,4),
    "count" INTEGER NOT NULL DEFAULT 1,
    "carats" DECIMAL(10,3) NOT NULL,

    CONSTRAINT "DesignStone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompanySetting" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL,
    "legalName" TEXT,
    "gstin" TEXT,
    "pan" TEXT,
    "stateName" TEXT NOT NULL DEFAULT 'Maharashtra',
    "stateCode" TEXT NOT NULL DEFAULT '27',
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "fyStart" TIMESTAMP(3) NOT NULL,
    "freezeDate" TIMESTAMP(3),
    "declaration" TEXT,
    "exchangeGoldPct" DECIMAL(5,2) NOT NULL DEFAULT 100,
    "exchangeDiamondPct" DECIMAL(5,2) NOT NULL DEFAULT 90,
    "buybackGoldPct" DECIMAL(5,2) NOT NULL DEFAULT 97,
    "buybackDiamondPct" DECIMAL(5,2) NOT NULL DEFAULT 80,
    "repairGstPct" DECIMAL(5,2) NOT NULL DEFAULT 18,

    CONSTRAINT "CompanySetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherSeries" (
    "id" TEXT NOT NULL,
    "type" "VoucherType" NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "nextNo" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "VoucherSeries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoneRate" (
    "id" TEXT NOT NULL,
    "stoneType" "StoneType" NOT NULL,
    "shape" TEXT NOT NULL DEFAULT 'Round',
    "quality" TEXT NOT NULL,
    "sizeFrom" DECIMAL(8,4) NOT NULL,
    "sizeTo" DECIMAL(8,4) NOT NULL,
    "costPerCarat" DECIMAL(12,2) NOT NULL,
    "salePerCarat" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "StoneRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nature" "AccountNature" NOT NULL,
    "parentId" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "AccountGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "code" TEXT,
    "acNo" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "printName" TEXT,
    "shortName" TEXT,
    "groupId" TEXT NOT NULL,
    "kind" "AccountKind" NOT NULL DEFAULT 'GENERAL',
    "segment" "CustomerSegment",
    "openingBalance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "openingFine" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "address" TEXT,
    "city" TEXT,
    "stateName" TEXT,
    "stateCode" TEXT,
    "pincode" TEXT,
    "country" TEXT DEFAULT 'India',
    "phone" TEXT,
    "mobile" TEXT,
    "email" TEXT,
    "website" TEXT,
    "dob" TIMESTAMP(3),
    "anniversary" TIMESTAMP(3),
    "occupation" TEXT,
    "reference" TEXT,
    "gstin" TEXT,
    "pan" TEXT,
    "tan" TEXT,
    "uidNo" TEXT,
    "msmeNo" TEXT,
    "hallmarkNo" TEXT,
    "tdsPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "tcsPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "discountPct" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "creditLimit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "bankName" TEXT,
    "bankAccountNo" TEXT,
    "ifsc" TEXT,
    "loyaltyPoints" INTEGER NOT NULL DEFAULT 0,
    "customerId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Voucher" (
    "id" TEXT NOT NULL,
    "type" "VoucherType" NOT NULL,
    "purpose" "VoucherPurpose" NOT NULL DEFAULT 'GENERAL',
    "series" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "locationId" TEXT,
    "toLocationId" TEXT,
    "accountId" TEXT,
    "partyName" TEXT,
    "partyPhone" TEXT,
    "narration" TEXT,
    "billNo" TEXT,
    "billDate" TIMESTAMP(3),
    "chequeNo" TEXT,
    "chequeDate" TIMESTAMP(3),
    "pdc" BOOLEAN NOT NULL DEFAULT false,
    "rateFixed" BOOLEAN NOT NULL DEFAULT false,
    "dueDate" TIMESTAMP(3),
    "interState" BOOLEAN NOT NULL DEFAULT false,
    "subtotal" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "taxable" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "cgst" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "sgst" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "igst" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tcs" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "roundOff" DECIMAL(8,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "settled" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" "VoucherStatus" NOT NULL DEFAULT 'POSTED',
    "refVoucherId" TEXT,
    "salesOrderId" TEXT,
    "createdById" TEXT NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherItem" (
    "id" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "lineNo" INTEGER NOT NULL,
    "itemId" TEXT,
    "variantId" TEXT,
    "rawMaterialId" TEXT,
    "description" TEXT NOT NULL,
    "hsn" TEXT,
    "purity" TEXT,
    "pcs" INTEGER NOT NULL DEFAULT 1,
    "grossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "lessWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "netWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "touch" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "wastage" DECIMAL(6,2) NOT NULL DEFAULT 0,
    "fineWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "stoneCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "metalRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "metalValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "labourRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "labourOn" TEXT NOT NULL DEFAULT 'WT',
    "labourAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "diamondRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "diamondValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "stoneValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "size" TEXT,
    "remarks" TEXT,
    "lineStatus" TEXT NOT NULL DEFAULT 'OPEN',

    CONSTRAINT "VoucherItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoucherSettlement" (
    "id" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reference" TEXT,

    CONSTRAINT "VoucherSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LedgerEntry" (
    "id" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "debit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "credit" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "fineDebit" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "fineCredit" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "narration" TEXT,
    "clearedAt" TIMESTAMP(3),

    CONSTRAINT "LedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DayClose" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "openingCash" DECIMAL(14,2) NOT NULL,
    "cashIn" DECIMAL(14,2) NOT NULL,
    "cashOut" DECIMAL(14,2) NOT NULL,
    "closingCash" DECIMAL(14,2) NOT NULL,
    "countedCash" DECIMAL(14,2) NOT NULL,
    "salesTotal" DECIMAL(14,2) NOT NULL,
    "closedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DayClose_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawMaterial" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "RawMaterialType" NOT NULL,
    "metalType" "MetalType",
    "purity" TEXT,
    "unit" TEXT NOT NULL,
    "shape" TEXT,
    "sizeRange" TEXT,
    "quality" TEXT,
    "reorderLevel" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RawMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RawMaterialStock" (
    "rawMaterialId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL DEFAULT 0,

    CONSTRAINT "RawMaterialStock_pkey" PRIMARY KEY ("rawMaterialId","locationId")
);

-- CreateTable
CREATE TABLE "RawMaterialMovement" (
    "id" TEXT NOT NULL,
    "rawMaterialId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantity" DECIMAL(14,3) NOT NULL,
    "rate" DECIMAL(12,2),
    "reference" TEXT,
    "note" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RawMaterialMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseRequest" (
    "id" TEXT NOT NULL,
    "prNo" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "requestedBy" TEXT NOT NULL,
    "reason" TEXT,
    "neededBy" TIMESTAMP(3),
    "status" "RequestStatus" NOT NULL DEFAULT 'PENDING',
    "decidedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseRequestItem" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "rawMaterialId" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,

    CONSTRAINT "PurchaseRequestItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrder" (
    "id" TEXT NOT NULL,
    "poNo" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "requestId" TEXT,
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedDate" TIMESTAMP(3),
    "status" "POStatus" NOT NULL DEFAULT 'DRAFT',
    "terms" TEXT,
    "total" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "rawMaterialId" TEXT,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unit" TEXT NOT NULL,
    "rate" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "receivedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,

    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceipt" (
    "id" TEXT NOT NULL,
    "grnNo" TEXT NOT NULL,
    "orderId" TEXT,
    "supplierId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supplierInvoiceNo" TEXT,
    "status" "GRNStatus" NOT NULL DEFAULT 'PENDING_QC',
    "qcBy" TEXT,
    "qcNotes" TEXT,
    "purchaseVoucherId" TEXT,
    "createdBy" TEXT NOT NULL,

    CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GoodsReceiptItem" (
    "id" TEXT NOT NULL,
    "grnId" TEXT NOT NULL,
    "poItemId" TEXT,
    "rawMaterialId" TEXT,
    "description" TEXT NOT NULL,
    "receivedQty" DECIMAL(12,3) NOT NULL,
    "acceptedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "rejectedQty" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "GoodsReceiptItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobCard" (
    "id" TEXT NOT NULL,
    "jobNo" TEXT NOT NULL,
    "salesOrderId" TEXT,
    "designId" TEXT,
    "productId" TEXT,
    "karigarId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "purity" TEXT NOT NULL,
    "touch" DECIMAL(6,2) NOT NULL,
    "targetNetWt" DECIMAL(10,3) NOT NULL,
    "targetDiaCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "allowedLossPct" DECIMAL(5,2) NOT NULL DEFAULT 2,
    "labourRate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3),
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" "JobStatus" NOT NULL DEFAULT 'PLANNED',
    "instructions" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobCard_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobMaterial" (
    "id" TEXT NOT NULL,
    "jobCardId" TEXT NOT NULL,
    "rawMaterialId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "fineWeight" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "voucherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobMaterial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobReceipt" (
    "id" TEXT NOT NULL,
    "jobCardId" TEXT NOT NULL,
    "pcs" INTEGER NOT NULL,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "fineWeight" DECIMAL(10,3) NOT NULL,
    "lossWeight" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "labourAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "voucherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inward" (
    "id" TEXT NOT NULL,
    "inwardNo" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "jobCardId" TEXT,
    "supplierId" TEXT,
    "locationId" TEXT NOT NULL,
    "stage" "InwardStage" NOT NULL DEFAULT 'QC',
    "notes" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InwardItem" (
    "id" TEXT NOT NULL,
    "inwardId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "stoneCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "costPrice" DECIMAL(12,2),
    "qcStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "qcRemarks" TEXT,
    "huid" TEXT,
    "hallmarkCentre" TEXT,
    "certLab" TEXT,
    "certificateNo" TEXT,
    "inventoryItemId" TEXT,

    CONSTRAINT "InwardItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesOrder" (
    "id" TEXT NOT NULL,
    "orderNo" TEXT NOT NULL,
    "type" "SalesOrderType" NOT NULL,
    "accountId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "orderDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveryDate" TIMESTAMP(3),
    "status" "SalesOrderStatus" NOT NULL DEFAULT 'CONFIRMED',
    "rateFixed" BOOLEAN NOT NULL DEFAULT false,
    "fixedRate" DECIMAL(12,2),
    "estimate" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "advance" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "poReference" TEXT,
    "notes" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SalesOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalesOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "productId" TEXT,
    "designId" TEXT,
    "purity" TEXT NOT NULL,
    "size" TEXT,
    "clarity" TEXT,
    "colour" TEXT,
    "pcs" INTEGER NOT NULL DEFAULT 1,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "rate" DECIMAL(12,2) NOT NULL,
    "labour" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estValue" DECIMAL(14,2) NOT NULL,
    "remarks" TEXT,
    "inventoryItemId" TEXT,

    CONSTRAINT "SalesOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Repair" (
    "id" TEXT NOT NULL,
    "repairNo" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "purity" TEXT,
    "grossWeightIn" DECIMAL(10,3) NOT NULL,
    "netWeightIn" DECIMAL(10,3),
    "ourTag" TEXT,
    "estimate" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "charge" DECIMAL(12,2),
    "promisedDate" TIMESTAMP(3),
    "karigarName" TEXT,
    "grossWeightOut" DECIMAL(10,3),
    "status" "RepairStatus" NOT NULL DEFAULT 'RECEIVED',
    "photoUrl" TEXT,
    "voucherId" TEXT,
    "log" JSONB NOT NULL DEFAULT '[]',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deliveredAt" TIMESTAMP(3),

    CONSTRAINT "Repair_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exchange" (
    "id" TEXT NOT NULL,
    "exchangeNo" TEXT NOT NULL,
    "kind" "ExchangeKind" NOT NULL,
    "accountId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "originalTag" TEXT,
    "description" TEXT NOT NULL,
    "purity" TEXT NOT NULL,
    "grossWeight" DECIMAL(10,3) NOT NULL,
    "netWeight" DECIMAL(10,3) NOT NULL,
    "touch" DECIMAL(6,2) NOT NULL,
    "fineWeight" DECIMAL(10,3) NOT NULL,
    "diamondCts" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "metalRate" DECIMAL(12,2) NOT NULL,
    "metalValue" DECIMAL(14,2) NOT NULL,
    "diamondValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "metalPct" DECIMAL(5,2) NOT NULL,
    "diamondPct" DECIMAL(5,2) NOT NULL,
    "finalValue" DECIMAL(14,2) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'VALUED',
    "voucherId" TEXT,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Exchange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Refund" (
    "id" TEXT NOT NULL,
    "refundNo" TEXT NOT NULL,
    "accountId" TEXT,
    "sourceRef" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "requestedBy" TEXT NOT NULL,
    "decidedBy" TEXT,
    "decidedNote" TEXT,
    "paymentVoucherId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockAudit" (
    "id" TEXT NOT NULL,
    "auditNo" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "startedBy" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "StockAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockAuditScan" (
    "id" TEXT NOT NULL,
    "auditId" TEXT NOT NULL,
    "tagNumber" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockAuditScan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReorderLevel" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "purity" TEXT NOT NULL DEFAULT 'ANY',
    "minPieces" INTEGER NOT NULL,

    CONSTRAINT "ReorderLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "source" TEXT NOT NULL DEFAULT 'WALK_IN',
    "interest" TEXT,
    "budget" DECIMAL(14,2),
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "assignedTo" TEXT,
    "accountId" TEXT,
    "nextFollowUp" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Reminder" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'TASK',
    "dueAt" TIMESTAMP(3) NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "accountId" TEXT,
    "userId" TEXT NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reminder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "segment" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "scheduledAt" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "audienceCount" INTEGER NOT NULL DEFAULT 0,
    "sentAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRule" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "minAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "approverRole" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ApprovalRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApprovalRequest" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "summary" TEXT NOT NULL,
    "approverRole" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requestedBy" TEXT NOT NULL,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApprovalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VoucherSeries_type_name_key" ON "VoucherSeries"("type", "name");

-- CreateIndex
CREATE UNIQUE INDEX "AccountGroup_name_key" ON "AccountGroup"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Account_code_key" ON "Account"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Account_acNo_key" ON "Account"("acNo");

-- CreateIndex
CREATE UNIQUE INDEX "Account_name_key" ON "Account"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Account_customerId_key" ON "Account"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "Voucher_number_key" ON "Voucher"("number");

-- CreateIndex
CREATE INDEX "Voucher_type_date_idx" ON "Voucher"("type", "date");

-- CreateIndex
CREATE INDEX "Voucher_accountId_idx" ON "Voucher"("accountId");

-- CreateIndex
CREATE INDEX "LedgerEntry_accountId_date_idx" ON "LedgerEntry"("accountId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "DayClose_locationId_date_key" ON "DayClose"("locationId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RawMaterial_code_key" ON "RawMaterial"("code");

-- CreateIndex
CREATE INDEX "RawMaterialMovement_rawMaterialId_createdAt_idx" ON "RawMaterialMovement"("rawMaterialId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseRequest_prNo_key" ON "PurchaseRequest"("prNo");

-- CreateIndex
CREATE UNIQUE INDEX "PurchaseOrder_poNo_key" ON "PurchaseOrder"("poNo");

-- CreateIndex
CREATE UNIQUE INDEX "GoodsReceipt_grnNo_key" ON "GoodsReceipt"("grnNo");

-- CreateIndex
CREATE UNIQUE INDEX "JobCard_jobNo_key" ON "JobCard"("jobNo");

-- CreateIndex
CREATE UNIQUE INDEX "Inward_inwardNo_key" ON "Inward"("inwardNo");

-- CreateIndex
CREATE UNIQUE INDEX "InwardItem_inventoryItemId_key" ON "InwardItem"("inventoryItemId");

-- CreateIndex
CREATE UNIQUE INDEX "SalesOrder_orderNo_key" ON "SalesOrder"("orderNo");

-- CreateIndex
CREATE UNIQUE INDEX "Repair_repairNo_key" ON "Repair"("repairNo");

-- CreateIndex
CREATE UNIQUE INDEX "Exchange_exchangeNo_key" ON "Exchange"("exchangeNo");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_refundNo_key" ON "Refund"("refundNo");

-- CreateIndex
CREATE UNIQUE INDEX "StockAudit_auditNo_key" ON "StockAudit"("auditNo");

-- CreateIndex
CREATE UNIQUE INDEX "StockAuditScan_auditId_tagNumber_key" ON "StockAuditScan"("auditId", "tagNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ReorderLevel_categoryId_locationId_purity_key" ON "ReorderLevel"("categoryId", "locationId", "purity");

-- CreateIndex
CREATE INDEX "ApprovalRequest_status_approverRole_idx" ON "ApprovalRequest"("status", "approverRole");

-- AddForeignKey
ALTER TABLE "DesignStone" ADD CONSTRAINT "DesignStone_designId_fkey" FOREIGN KEY ("designId") REFERENCES "Design"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountGroup" ADD CONSTRAINT "AccountGroup_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AccountGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "AccountGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_toLocationId_fkey" FOREIGN KEY ("toLocationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_refVoucherId_fkey" FOREIGN KEY ("refVoucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "SalesOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherItem" ADD CONSTRAINT "VoucherItem_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherItem" ADD CONSTRAINT "VoucherItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherItem" ADD CONSTRAINT "VoucherItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherItem" ADD CONSTRAINT "VoucherItem_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherSettlement" ADD CONSTRAINT "VoucherSettlement_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoucherSettlement" ADD CONSTRAINT "VoucherSettlement_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "LedgerEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DayClose" ADD CONSTRAINT "DayClose_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawMaterialStock" ADD CONSTRAINT "RawMaterialStock_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawMaterialStock" ADD CONSTRAINT "RawMaterialStock_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RawMaterialMovement" ADD CONSTRAINT "RawMaterialMovement_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseRequestItem" ADD CONSTRAINT "PurchaseRequestItem_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PurchaseRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseRequestItem" ADD CONSTRAINT "PurchaseRequestItem_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PurchaseRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOrderItem" ADD CONSTRAINT "PurchaseOrderItem_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_grnId_fkey" FOREIGN KEY ("grnId") REFERENCES "GoodsReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_poItemId_fkey" FOREIGN KEY ("poItemId") REFERENCES "PurchaseOrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_salesOrderId_fkey" FOREIGN KEY ("salesOrderId") REFERENCES "SalesOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_designId_fkey" FOREIGN KEY ("designId") REFERENCES "Design"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_karigarId_fkey" FOREIGN KEY ("karigarId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCard" ADD CONSTRAINT "JobCard_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMaterial" ADD CONSTRAINT "JobMaterial_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMaterial" ADD CONSTRAINT "JobMaterial_rawMaterialId_fkey" FOREIGN KEY ("rawMaterialId") REFERENCES "RawMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobReceipt" ADD CONSTRAINT "JobReceipt_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inward" ADD CONSTRAINT "Inward_jobCardId_fkey" FOREIGN KEY ("jobCardId") REFERENCES "JobCard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inward" ADD CONSTRAINT "Inward_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InwardItem" ADD CONSTRAINT "InwardItem_inwardId_fkey" FOREIGN KEY ("inwardId") REFERENCES "Inward"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InwardItem" ADD CONSTRAINT "InwardItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InwardItem" ADD CONSTRAINT "InwardItem_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesOrder" ADD CONSTRAINT "SalesOrder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesOrder" ADD CONSTRAINT "SalesOrder_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalesOrderItem" ADD CONSTRAINT "SalesOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "SalesOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repair" ADD CONSTRAINT "Repair_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repair" ADD CONSTRAINT "Repair_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Repair" ADD CONSTRAINT "Repair_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exchange" ADD CONSTRAINT "Exchange_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Exchange" ADD CONSTRAINT "Exchange_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "Voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockAudit" ADD CONSTRAINT "StockAudit_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockAuditScan" ADD CONSTRAINT "StockAuditScan_auditId_fkey" FOREIGN KEY ("auditId") REFERENCES "StockAudit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;
