import {
  retailerApi
} from '../../server/api.mjs';

export default function handler(req, res) {

  return retailerApi(req, res);

}