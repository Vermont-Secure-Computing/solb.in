# Security Policy

## Supported Versions

solb.in is experimental. Please test against the latest revision of the main branch. No long-term support or security response SLA is currently promised.

## Reporting a Vulnerability

Please report suspected vulnerabilities privately using the repository's [Security advisories page](https://github.com/Vermont-Secure-Computing/solb.in/security/advisories) and its private reporting option, if enabled.

If private reporting is unavailable, contact the maintainers privately through an established channel. Do not post vulnerability details in public issues.

Include the affected version or commit, a description of the impact, and reproducible steps using Devnet and disposable test keys. Never share private keys, seed phrases, credentials, or sensitive user data.

Please allow maintainers a reasonable opportunity to investigate and address the issue before public disclosure.

## Safe Usage

Use a trusted local build, start with Devnet, and independently inspect transactions before signing or broadcasting.

Ensure that the selected network matches the network used to generate the transaction.

Transaction review is recommended but is not required before signing or broadcasting. Signing is performed locally without requiring RPC access.

Private keys are retained in the current page for repeated signing and are not intentionally stored in persistent browser storage. Use the Clear button when signing is complete.

Keypair files are cleared after each signing attempt. All signing credentials are cleared when switching networks.

Input masking and clipboard restrictions do not prevent access through browser developer tools or malicious browser extensions. Browser-based key handling cannot guarantee complete erasure of sensitive data from memory.

Transaction details, structural checks and signature verification results are provided for informational purposes only. Successful review or RPC preflight does not guarantee transaction safety or successful execution.

Users are responsible for understanding the transactions they sign and broadcast. Avoid testing against other users' funds or accounts.

Use at your own risk.
