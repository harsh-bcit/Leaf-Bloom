import { gurgaonApi } from '../../gurgaon-api.mjs';

export default function handler(req, res) {
  return gurgaonApi(req, res);
}
