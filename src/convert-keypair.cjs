const fs = require("node:fs");
const { Keypair } = require("@solana/web3.js");
const bs58 = require("bs58").default;

async function convert() {
    const privateKey = fs.readFileSync(0, "utf8").trim();
    const secretKey = bs58.decode(privateKey);

    try {
        if (secretKey.length !== 64) {
            throw new Error("Invalid Solana private key length.");
        }

        const keypair = await Keypair.fromSecretKey(secretKey);

        fs.writeFileSync(
            "keypair.json",
            JSON.stringify(Array.from(secretKey)),
            { mode: 0o600, flag: "wx" }
        );

        console.log("Wallet address:", keypair.publicKey.toBase58());
        console.log("Successfully created keypair.json");
    } finally {
        secretKey.fill(0);
    }
}

convert().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});