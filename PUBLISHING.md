# Publishing telemetry-analyzer

Use Node 24 and npm 11. Work from a clean, reviewed checkout. For a new release choose an unused semantic version in package.json and synchronize the lockfile with `npm install --package-lock-only`. The initial candidate is 0.1.0. Check the package name and publishing rights at release time.

1. Use a public npm account with publishing permission and two-factor authentication. Verify the registry and identity before releasing.

   ```sh
   npm config get registry
   npm login --registry=https://registry.npmjs.org/
   npm whoami --registry=https://registry.npmjs.org/
   npm view telemetry-analyzer versions --registry=https://registry.npmjs.org/
   ```

   A first release may return E404. Confirm the name in the public registry. If another maintainer owns it, choose a different name or scope before publishing.

2. From a clean checkout with an empty dist directory, install locked dependencies and pack. The prepack hook tests the sources and compiles TypeScript. Review the printed file list for unexpected or private files.

   ```sh
   npm ci
   npm pack
   npm publish ./telemetry-analyzer-0.1.0.tgz --dry-run --access public --registry=https://registry.npmjs.org/
   npm exec --yes --package=./telemetry-analyzer-0.1.0.tgz -- telemetry-analyzer --help
   ```

3. Substitute the actual packed version in the commands. Publish the reviewed tarball once and complete the npm authentication challenge.

   ```sh
   npm publish ./telemetry-analyzer-0.1.0.tgz --access public --registry=https://registry.npmjs.org/
   npm view telemetry-analyzer@0.1.0 version bin dist.integrity --registry=https://registry.npmjs.org/
   ```

If the publish response is uncertain, check the registry before retrying. Release corrections under a fresh version. Keep credentials in your local npm configuration. [npm publish](https://docs.npmjs.com/cli/v11/commands/npm-publish/)
