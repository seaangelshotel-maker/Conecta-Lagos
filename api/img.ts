import type { Req, Res } from '../server/http.js';
import { handleImg } from '../server/seo.js';

export default function handler(req: Req, res: Res) {
    return handleImg(req, res);
}
