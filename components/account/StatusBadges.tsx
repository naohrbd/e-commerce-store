import { Badge } from "@/components/ui/badge";
import type { OrderStatus, PaymentStatus } from "@/lib/shop-config";

type BadgeVariant = React.ComponentProps<typeof Badge>["variant"];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const ORDER_STATUS_VARIANT: Record<OrderStatus, BadgeVariant> = {
  pending: "warning",
  confirmed: "secondary",
  processing: "secondary",
  shipped: "default",
  delivered: "success",
  cancelled: "destructive",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

const PAYMENT_STATUS_VARIANT: Record<PaymentStatus, BadgeVariant> = {
  pending: "warning",
  paid: "success",
  failed: "destructive",
  refunded: "outline",
};

export function OrderStatusBadge({ status, className }: { status: OrderStatus; className?: string }) {
  return (
    <Badge variant={ORDER_STATUS_VARIANT[status]} className={className}>
      {ORDER_STATUS_LABEL[status]}
    </Badge>
  );
}

export function PaymentStatusBadge({ status, className }: { status: PaymentStatus; className?: string }) {
  return (
    <Badge variant={PAYMENT_STATUS_VARIANT[status]} className={className}>
      {PAYMENT_STATUS_LABEL[status]}
    </Badge>
  );
}
