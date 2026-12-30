import React from "react";
import CustomerVisitsHistory from "../../components/GuestHistorySearch";

// Mobile App -> CUSTOMER VISIT HISTORY: the web Customer Visits History search as a page
// (like Day Amount Transaction), without upload / template / download / close.
export default function MobileCustomerVisits() {
  return <CustomerVisitsHistory page open hideImport />;
}
