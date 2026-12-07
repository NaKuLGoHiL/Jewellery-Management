-- CreateIndex
CREATE INDEX "Account_kind_active_name_idx" ON "Account"("kind", "active", "name");

-- CreateIndex
CREATE INDEX "Account_mobile_idx" ON "Account"("mobile");

-- CreateIndex
CREATE INDEX "Account_phone_idx" ON "Account"("phone");

-- CreateIndex
CREATE INDEX "Account_gstin_idx" ON "Account"("gstin");

-- CreateIndex
CREATE INDEX "Exchange_originalTag_idx" ON "Exchange"("originalTag");

-- CreateIndex
CREATE INDEX "Exchange_accountId_idx" ON "Exchange"("accountId");

-- CreateIndex
CREATE INDEX "InventoryItem_status_receivedAt_idx" ON "InventoryItem"("status", "receivedAt");

-- CreateIndex
CREATE INDEX "JobCard_status_dueDate_idx" ON "JobCard"("status", "dueDate");

-- CreateIndex
CREATE INDEX "JobCard_karigarId_purity_idx" ON "JobCard"("karigarId", "purity");

-- CreateIndex
CREATE INDEX "JobCard_salesOrderId_idx" ON "JobCard"("salesOrderId");

-- CreateIndex
CREATE INDEX "Lead_phone_idx" ON "Lead"("phone");

-- CreateIndex
CREATE INDEX "Lead_status_idx" ON "Lead"("status");

-- CreateIndex
CREATE INDEX "Order_paymentStatus_createdAt_idx" ON "Order"("paymentStatus", "createdAt");

-- CreateIndex
CREATE INDEX "Order_channel_status_idx" ON "Order"("channel", "status");

-- CreateIndex
CREATE INDEX "Product_status_name_idx" ON "Product"("status", "name");

-- CreateIndex
CREATE INDEX "Product_designId_idx" ON "Product"("designId");

-- CreateIndex
CREATE INDEX "PurchaseOrder_status_idx" ON "PurchaseOrder"("status");

-- CreateIndex
CREATE INDEX "PurchaseOrder_supplierId_idx" ON "PurchaseOrder"("supplierId");

-- CreateIndex
CREATE INDEX "Refund_sourceRef_idx" ON "Refund"("sourceRef");

-- CreateIndex
CREATE INDEX "Refund_accountId_idx" ON "Refund"("accountId");

-- CreateIndex
CREATE INDEX "Repair_status_promisedDate_idx" ON "Repair"("status", "promisedDate");

-- CreateIndex
CREATE INDEX "Repair_accountId_idx" ON "Repair"("accountId");

-- CreateIndex
CREATE INDEX "Repair_ourTag_idx" ON "Repair"("ourTag");

-- CreateIndex
CREATE INDEX "SalesOrder_status_deliveryDate_idx" ON "SalesOrder"("status", "deliveryDate");

-- CreateIndex
CREATE INDEX "SalesOrder_accountId_idx" ON "SalesOrder"("accountId");

-- CreateIndex
CREATE INDEX "Voucher_status_date_idx" ON "Voucher"("status", "date");

-- CreateIndex
CREATE INDEX "Voucher_salesOrderId_idx" ON "Voucher"("salesOrderId");
