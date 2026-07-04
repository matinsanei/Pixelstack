// Gateway registry stub - not used in lite mode
export function getRegisteredSlugs() { return []; }
export function invalidateCache() {}
export const GatewayRegistry = {
  getGateway(_id: string) { return null; },
  getAllGateways() { return []; },
  registerGateway(_gateway: any) {},
};
export default GatewayRegistry;
