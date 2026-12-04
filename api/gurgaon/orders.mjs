import { gurgaonApi } from '../../server/api.mjs';

export default function handler(req, res) {
  return gurgaonApi(req, res);
}
