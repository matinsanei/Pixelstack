// Payment service stub - not used in lite mode
export const paymentService = {
  async createPayment(_orderId: string, _gatewayId: string, _amount: string) {
    return { id: 'stub', status: 'pending' };
  },
  async getPaymentStatus(_paymentId: string) {
    return { status: 'stub' };
  },
  async processCallback(_gatewayId: string, _payload: any) {
    return { success: true };
  },
};

export default paymentService;
