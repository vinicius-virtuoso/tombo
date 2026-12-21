import type { NextConfig } from 'next';

// tudo é gerado no build a partir de ../api/openapi.json
const config: NextConfig = { output: 'export' };

export default config;
