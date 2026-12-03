
export interface AddressInput {
  recipientName: string;
  street: string;
  streetNumber: string;
  complement: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postalCode: string;
}

export interface Address extends AddressInput {
  id: number;
}

export type PaymentMethod =
  | "Pix"
  | "Cartão"
  | "Boleto";

export type OrderStatus =
  | "criado"
  | "pago"
  | "enviado"
  | "entregue"
  | "cancelado";

export type PaymentStatus =
  | "pendente"
  | "aprovado"
  | "recusado"
  | "estornado";

export interface OrderItem {
  id: number;
  productId: string;
  productTitle: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Payment {
  id: number;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  createdAt: string;
}

export interface Order {
  id: number;
  status: OrderStatus;
  totalAmount: number;
  addressId: number;
  shippingAddressSnapshot: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: Payment[];
}
