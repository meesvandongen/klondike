// Bundle only Sigstore's offline verifier and public trust material into the app.
const { bundleFromJSON } = require("@sigstore/bundle");
const { TrustedRoot } = require("@sigstore/protobuf-specs");
const { Verifier, toTrustMaterial, toSignedEntity } = require("@sigstore/verify");
const seeds = require("@sigstore/tuf/seeds.json");
const root = seeds["https://tuf-repo-cdn.sigstore.dev"].targets["trusted_root.json"];
const trusted = TrustedRoot.fromJSON(JSON.parse(Buffer.from(root, "base64")));
const verifier = new Verifier(toTrustMaterial(trusted));

module.exports = (signature, payload) => {
  const entity = toSignedEntity(bundleFromJSON(signature), payload);
  verifier.verify(entity, {
    subjectAlternativeName:
      "^https://github\\.com/meesvandongen/klondike/\\.github/workflows/build\\.yml@refs/heads/main$",
    extensions: { issuer: "https://token.actions.githubusercontent.com" },
  });
};
