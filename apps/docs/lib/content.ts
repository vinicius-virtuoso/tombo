import spec from '../../api/openapi.json';
import { parseSpec } from './spec';

export const tags = parseSpec(spec);
export const title = spec.info.title;
export const version = spec.info.version;
export const REPO_URL = 'https://github.com/vinicius-virtuoso/tombo';
