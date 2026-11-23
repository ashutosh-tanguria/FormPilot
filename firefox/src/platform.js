export const api = globalThis.browser ?? globalThis.chrome;
export const isFirefox =
  !!api.runtime.getManifest().browser_specific_settings?.gecko;
export const dataTypes = [
  "authenticationInfo",
  "websiteContent",
  "personallyIdentifyingInfo",
  "personalCommunications",
  "locationInfo",
  "healthInfo",
  "financialAndPaymentInfo",
];
export function dataPermission(types = dataTypes) {
  return { data_collection: types };
}
export async function checkTransmission(types = dataTypes) {
  if (isFirefox && !(await api.permissions.contains(dataPermission(types))))
    throw Error("Enable Firefox AI data permissions in AI providers first.");
}
