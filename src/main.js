
import "./style.css";
import bs58 from "bs58";
import {
    VersionedTransaction,
    PACKET_DATA_SIZE,
    SystemProgram,
    ComputeBudgetProgram,
    PublicKey,
    Connection,
    Keypair
} from "@solana/web3.js";

import { decodeIdlInstruction } from "./idlDecoder.js";
import truthDevnetIdl from "./idls/truth-devnet.json";
import truthMainnetIdl from "./idls/truth-mainnet.json";
import solbetxDevnetIdl from "./idls/solbetx-devnet.json";
import solbetxMainnetIdl from "./idls/solbetx-mainnet.json";
import predictsolDevnetIdl from "./idls/predictsol-devnet.json";
import predictsolMainnetIdl from "./idls/predictsol-mainnet.json";
import solzaarDevnetIdl from "./idls/solzaar-devnet.json";
import solzaarMainnetIdl from "./idls/solzaar-mainnet.json";
import solzaarEscrowDevnetIdl from "./idls/solzaar-escrow-devnet.json";
import solzaarEscrowMainnetIdl from "./idls/solzaar-escrow-mainnet.json";


const DEVNET_RPC_URL = "https://api.devnet.solana.com";
const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

const TRUTH_DEVNET_PROGRAM_ID =  "jQkyaTq7X9YphoWizETjJf1c1mAZzQPV5iR7afHk5s1";
const TRUTH_MAINNET_PROGRAM_ID = "A1TH3GZoz6QV4wPECMH2r3tnV3wEWvEtwZwGnfP3U6RX";
const SOLBETX_DEVNET_PROGRAM_ID = "B8XxuJynFpSVkuYumB6mXFxHEkDvdddavCudCHH7NJWM";
const SOLBETX_MAINNET_PROGRAM_ID = "DAanVG7q38LfrTsxuGPn6gxWU7jKtEChXhiiJVNCZv4G";
const PREDICTSOL_DEVNET_PROGRAM_ID = "4cRRBKBMEeNDJXvsHTkEVoEBgnSw4jFTfMXCQwL6n1qt";
const PREDICTSOL_MAINNET_PROGRAM_ID = "BRjCjFUFQmd3tVCSvWH8NqkJyULbgRKzTTbFzdZzsotV";
const SOLZAAR_DEVNET_PROGRAM_ID = "Hz4PTohCwEEWfNVLVqWq2V1e7BEcuDEfb2kLUxniWmjo";
const SOLZAAR_MAINNET_PROGRAM_ID = "BbMWGQMAp4otzQLps5dkwHrCzaykdTCdBMqwomhBBwZV";
const SOLZAAR_ESCROW_DEVNET_PROGRAM_ID = "3vLE5A56nctd7wVhBcgCtrDktLGVJXznDicmzycHkGRE";
const SOLZAAR_ESCROW_MAINNET_PROGRAM_ID = "J6oeUYbGXSdKyH4d1YhtHoCuEA79d9FQurmsim82KN5A";



const idlRegistry = new Map([
    [TRUTH_DEVNET_PROGRAM_ID, {
        name: "Truth Network (Devnet)",
        idl: truthDevnetIdl,
        source: "builtin"
    }],
    [TRUTH_MAINNET_PROGRAM_ID, {
        name: "Truth Network (Mainnet)",
        idl: truthMainnetIdl,
        source: "builtin"
    }],
    [SOLBETX_DEVNET_PROGRAM_ID, {
        name: "SolBetX (Devnet)",
        idl: solbetxDevnetIdl,
        source: "builtin"
    }],
    [SOLBETX_MAINNET_PROGRAM_ID, {
        name: "SolBetX (Mainnet)",
        idl: solbetxMainnetIdl,
        source: "builtin"
    }],
    [PREDICTSOL_DEVNET_PROGRAM_ID, {
        name: "PredictSol (Devnet)",
        idl: predictsolDevnetIdl,
        source: "builtin"
    }],
    [PREDICTSOL_MAINNET_PROGRAM_ID, {
        name: "PredictSol (Mainnet)",
        idl: predictsolMainnetIdl,
        source: "builtin"
    }],
    [SOLZAAR_DEVNET_PROGRAM_ID, {
        name: "SolZaar (Devnet)",
        idl: solzaarDevnetIdl,
        source: "builtin"
    }],
    [SOLZAAR_MAINNET_PROGRAM_ID, {
        name: "SolZaar (Mainnet)",
        idl: solzaarMainnetIdl,
        source: "builtin"
    }],
    [SOLZAAR_ESCROW_DEVNET_PROGRAM_ID, {
        name: "SolZaar Escrow (Devnet)",
        idl: solzaarEscrowDevnetIdl,
        source: "builtin"
    }],
    [SOLZAAR_ESCROW_MAINNET_PROGRAM_ID, {
        name: "SolZaar Escrow (Mainnet)",
        idl: solzaarEscrowMainnetIdl,
        source: "builtin"
    }]
]);

function getProgramIdl(programId) {
    const entry = idlRegistry.get(programId);

    if (!entry) {
        return null;
    }

    if (entry.idl.address !== programId) {
        throw new Error("IDL program ID mismatch.");
    }

    return entry;
}

//const MAINNET_RPC_URL = "https://api.mainnet-beta.solana.com";
const MAINNET_RPC_URL = "https://solana-rpc.publicnode.com";
const MAINNET_GENESIS_HASH = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

const NETWORKS = {
    devnet: {
        name: "Devnet",
        rpcUrl: DEVNET_RPC_URL,
        genesisHash: DEVNET_GENESIS_HASH
    },
    mainnet: {
        name: "Mainnet",
        rpcUrl: MAINNET_RPC_URL,
        genesisHash: MAINNET_GENESIS_HASH
    }
};

let selectedNetwork = "devnet";

function getNetwork() {
    return NETWORKS[selectedNetwork];
}

async function getVerifiedConnection() {
    const network = getNetwork();
    const connection = new Connection(network.rpcUrl, "confirmed");

    if (await connection.getGenesisHash() !== network.genesisHash) {
        throw new Error(`RPC network mismatch. Expected ${network.name}.`);
    }

    return connection;
}

const tabs = document.querySelectorAll(".tab");
const sections = document.querySelectorAll(".tab-content");
const networkSelect = document.getElementById("network");
networkSelect.value = selectedNetwork;

// Verify tab
const verifyInput = document.getElementById("verify-transaction");
const verifyBtn = document.getElementById("verify-btn");

// Sign tab
const signInput = document.getElementById("sign-transaction");
const keypairFile = document.getElementById("keypair-file");
const privateKeyInput = document.getElementById("private-key");
const signBtn = document.getElementById("sign-btn");
const signedOutput = document.getElementById("signed-transaction");
const copySignedBtn = document.getElementById("copy-signed-btn");

// Broadcast tab
const broadcastInput = document.getElementById("broadcast-transaction");
const broadcastBtn = document.getElementById("broadcast-btn");
const broadcastSignature = document.getElementById("broadcast-signature");
const broadcastStatus = document.getElementById("broadcast-status");
const rpcInput = document.getElementById("rpc-url");

let verifiedTransaction = null;

function showTab(tabId) {
    tabs.forEach(tab => {
        const active = tab.dataset.tab === tabId;
        tab.classList.toggle("active", active);
        tab.setAttribute("aria-pressed", String(active));
    });

    sections.forEach(section => {
        section.hidden = section.id !== tabId;
    });
}

tabs.forEach(tab => {
    tab.addEventListener("click", () => {
        showTab(tab.dataset.tab);
    });
});

function decodeBase64(value) {
    const base64 = value.trim();

    if (!base64) {
        throw new Error("Please enter a transaction.");
    }

    if (base64.length > Math.ceil(PACKET_DATA_SIZE / 3) * 4) {
        throw new Error("Transaction exceeds the maximum allowed size.");
    }

    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));

    if (bytes.length > PACKET_DATA_SIZE) {
        throw new Error("Transaction exceeds the maximum allowed size.");
    }

    if (btoa(binary) !== base64) {
        throw new Error("Invalid or non-canonical Base64 transaction.");
    }

    return bytes;
}

async function decodeInstructions(message, accountKeys) {

    return Promise.all(message.compiledInstructions.map(async (ix, index) => {
        const programId = accountKeys[ix.programIdIndex];

        if (!programId) {
            throw new Error("Invalid instruction program index.");
        }

        const accounts = ix.accountKeyIndexes.map(accountIndex => {
            const publicKey = accountKeys[accountIndex];

            if (!publicKey) {
                throw new Error("Invalid instruction account index.");
            }

            return {
                address: publicKey.toBase58(),
                signer: message.isAccountSigner(accountIndex),
                writable: message.isAccountWritable(accountIndex)
            };
        });

        const data = new Uint8Array(ix.data);

        const rawDetails = {
            index: index + 1,
            programId: programId.toBase58(),
            program: "Unknown Program",
            instruction: "Unknown Instruction",
            accounts,
            data: Array.from(data, byte =>
                byte.toString(16).padStart(2, "0")
            ).join("")
        };

        const details = {
            ...rawDetails,
            accounts: accounts.map(account => ({ ...account }))
        };
        try {
            if (programId.equals(SystemProgram.programId)) {
                details.program = "System Program";

                if (data.length === 12 && accounts.length === 2) {
                    const view = new DataView(
                        data.buffer,
                        data.byteOffset,
                        data.byteLength
                    );

                    if (view.getUint32(0, true) === 2) {
                        const lamports = view.getBigUint64(4, true);
                        const whole = lamports / 1000000000n;
                        const fraction = lamports % 1000000000n;

                        details.instruction = "Transfer";
                        details.sender = accounts[0].address;
                        details.recipient = accounts[1].address;
                        details.lamports = lamports.toString();
                        details.amount = `${whole}.${fraction.toString().padStart(9, "0")}`;
                    }
                }
            }

            if (programId.equals(ComputeBudgetProgram.programId)) {
                details.program = "Compute Budget Program";

                const view = new DataView(
                    data.buffer,
                    data.byteOffset,
                    data.byteLength
                );

                if (data.length === 5 && data[0] === 2) {
                    details.instruction = "Set Compute Unit Limit";
                    details.computeUnitLimit = view.getUint32(1, true);
                } else if (data.length === 9 && data[0] === 3) {
                    details.instruction = "Set Compute Unit Price";
                    details.computeUnitPrice = view.getBigUint64(1, true).toString();
                }
            }

            // IDL-based instruction decoding
            const entry = getProgramIdl(details.programId);

            if (entry) {
                details.program = entry.name;

                const decoded = decodeIdlInstruction(entry.idl, data);

                if (decoded) {
                    if (accounts.length !== decoded.accounts.length) {
                        throw new Error("Invalid instruction account count.");
                    }

                    details.instruction = decoded.name
                        .split("_")
                        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(" ");

                    details.args = decoded.args;

                    details.accounts.forEach((account, index) => {
                        const definition = decoded.accounts[index];

                        account.name = definition.name
                            .split("_")
                            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(" ");

                        if (definition.optional && account.address === details.programId) {
                            account.name += " (Not Provided)";
                        }
                    });

                    if (
                        details.programId === TRUTH_DEVNET_PROGRAM_ID ||
                        details.programId === TRUTH_MAINNET_PROGRAM_ID
                    ) {
                        const args = Object.fromEntries(
                            decoded.args.map(arg => [arg.name, arg.value])
                        );

                        if (decoded.name === "create_question") {
                            const reward = args.reward;

                            details.questionText = args.question_text;
                            details.rewardLamports = reward.toString();
                            details.reward = `${reward / 1000000000n}.${(reward % 1000000000n)
                                .toString().padStart(9, "0")}`;

                            details.commitEndTime = args.commit_end_time.toString();
                            details.revealEndTime = args.reveal_end_time.toString();
                        }

                        if (decoded.name === "commit_vote") {
                            details.commitment = args.commitment
                                .map(byte => byte.toString(16).padStart(2, "0"))
                                .join("");
                        }
                    }

                    if (
                        details.programId === SOLBETX_DEVNET_PROGRAM_ID ||
                        details.programId === SOLBETX_MAINNET_PROGRAM_ID
                    ) {
                        if (decoded.name === "place_bet") {
                            const args = Object.fromEntries(
                                decoded.args.map(arg => [arg.name, arg.value])
                            );

                            const lamports = args.amount;
                            const whole = lamports / 1000000000n;
                            const fraction = lamports % 1000000000n;

                            details.betOption = args.is_option_1 ? "Option 1" : "Option 2";
                            details.lamports = lamports.toString();
                            details.amount = `${whole}.${fraction.toString().padStart(9, "0")}`;
                        }
                    }
                }
            }

            return details;
        } catch (error) {
            return {
                ...rawDetails,
                program: details.program,
                decodingError: error.message
            };
        }

    }));
}

function verifyTransaction(resolvedAccountKeys, instructions) {
    const errors = [];

    if (!instructions.length) {
        errors.push("Transaction contains no instructions.");
    }

    const accountKeys = resolvedAccountKeys.map(
        key => key.toBase58()
    );

    if (new Set(accountKeys).size !== accountKeys.length) {
        errors.push("Duplicate transaction account keys.");
    }

    for (const ix of instructions) {
        const programIndex = accountKeys.indexOf(ix.programId);

        if (programIndex === -1) {
            errors.push("Invalid instruction program address.");
        }

        for (const account of ix.accounts) {
            if (!accountKeys.includes(account.address)) {
                errors.push(`Invalid instruction account: ${account.address}`);
            }
        }
    }

    return {
        passed: errors.length === 0,
        errors
    };
}

async function resolveAccountKeys(message) {
    if (!message.addressTableLookups?.length) {
        return message.staticAccountKeys;
    }

    const connection = await getVerifiedConnection();

    const lookupTables = await Promise.all(
        message.addressTableLookups.map(async lookup => {
            const { value } = await connection.getAddressLookupTable(
                lookup.accountKey
            );

            if (!value) {
                throw new Error(
                    `Address lookup table not found: ${lookup.accountKey.toBase58()}`
                );
            }

            return value;
        })
    );

    return message.getAccountKeys({
        addressLookupTableAccounts: lookupTables
    }).keySegments().flat();
}

async function decodeTransaction(value) {
    const bytes = decodeBase64(value);
    const transaction = VersionedTransaction.deserialize(bytes);
    const message = transaction.message;

    const serialized = await transaction.serialize();

    if (
        serialized.length !== bytes.length ||
        serialized.some((byte, index) => byte !== bytes[index])
    ) {
        throw new Error("Non-canonical serialized transaction.");
    }

    if (transaction.version !== "legacy" && transaction.version !== 0) {
        throw new Error("Unsupported transaction version.");
    }

    const accountKeys = message.staticAccountKeys;
    const requiredSignatures = message.header.numRequiredSignatures;

    if (!accountKeys.length || !requiredSignatures ||
        requiredSignatures > accountKeys.length ||
        transaction.signatures.length !== requiredSignatures) {
        throw new Error("Invalid transaction signer information.");
    }

    const { numReadonlySignedAccounts, numReadonlyUnsignedAccounts } = message.header;

    if (
        numReadonlySignedAccounts >= requiredSignatures ||
        numReadonlyUnsignedAccounts > accountKeys.length - requiredSignatures
    ) {
        throw new Error("Invalid transaction header.");
    }

    const messageBytes = await message.serialize();
    const signerDetails = [];

    for (let index = 0; index < requiredSignatures; index++) {
        const signature = transaction.signatures[index];
        const hasSignature = signature.some(byte => byte !== 0);

        let valid = false;

        if (hasSignature) {
            const publicKey = await crypto.subtle.importKey(
                "raw",
                accountKeys[index].toBytes(),
                { name: "Ed25519" },
                false,
                ["verify"]
            );

            valid = await crypto.subtle.verify(
                { name: "Ed25519" },
                publicKey,
                signature,
                messageBytes
            );
        }

        signerDetails.push({
            address: accountKeys[index].toBase58(),
            hasSignature,
            valid
        });
    }

    const hasSignature = signerDetails.some(
        signer => signer.hasSignature
    );

    const hasInvalidSignature = signerDetails.some(
        signer => signer.hasSignature && !signer.valid
    );

    const signatureValid = signerDetails.every(
        signer => signer.hasSignature && signer.valid
    );

    const resolvedAccountKeys = await resolveAccountKeys(message);
    const instructions = await decodeInstructions(message, resolvedAccountKeys);
    const verification = verifyTransaction(resolvedAccountKeys, instructions);

    return {
        version: transaction.version,
        feePayer: accountKeys[0].toBase58(),
        blockhash: message.recentBlockhash,
        signers: accountKeys
            .slice(0, requiredSignatures)
            .map(key => key.toBase58()),
        hasSignature,
        signatureValid,
        hasInvalidSignature,
        signerDetails,
        instructions,
        verification
    };
}

function resetTransactionDetails() {
    [
        "tx-version",
        "tx-fee-payer",
        "tx-blockhash",
        "tx-signers",
        "tx-signature-status",
        "tx-instructions",
        "tx-verification"
    ].forEach(id => {
        document.getElementById(id).textContent = "—";
    });

    document.getElementById("instruction-details").replaceChildren();
}

function displayInstructions(instructions) {
    const container = document.getElementById("instruction-details");
    container.replaceChildren();

    instructions.forEach(ix => {
        const card = document.createElement("div");
        card.className = "instruction-card";

        const heading = document.createElement("h3");
        heading.textContent = `Instruction #${ix.index}`;
        card.appendChild(heading);

        const details = document.createElement("dl");
        details.className = "details";

        function addDetail(label, value) {
            const dt = document.createElement("dt");
            const dd = document.createElement("dd");

            dt.textContent = label;
            dd.textContent = value;

            details.append(dt, dd);
        }

        addDetail("Program", ix.program);
        addDetail("Program ID", ix.programId);
        addDetail("Instruction", ix.instruction);

        if (ix.decodingError) {
            addDetail(
                "Decoding Warning",
                `Unable to decode instruction: ${ix.decodingError.replace(/\.+$/, "")}. Review the raw data before signing.`
            );
        } else if (ix.instruction === "Unknown Instruction") {
            addDetail(
                "Decoding Warning",
                "Instruction not recognized. Review the raw data before signing."
            );
        }

        if (ix.sender !== undefined) {
            addDetail("Sender", ix.sender);
            addDetail("Recipient", ix.recipient);
            addDetail("Amount", `${ix.amount} SOL`);
            addDetail("Lamports", ix.lamports);
        }

        if (ix.computeUnitLimit !== undefined) {
            addDetail("Compute Unit Limit", ix.computeUnitLimit);
        }

        if (ix.computeUnitPrice !== undefined) {
            addDetail(
                "Compute Unit Price",
                `${ix.computeUnitPrice} micro-lamports/CU`
            );
        }

        if (ix.betOption !== undefined) {
            addDetail("Selected Option", ix.betOption);
            addDetail("Bet Amount", `${ix.amount} SOL`);
            addDetail("Lamports", ix.lamports);
        }

        if (ix.commitment !== undefined) {
            addDetail("Commitment Hash", ix.commitment);
        }

        if (ix.questionText !== undefined) {
            addDetail("Question", ix.questionText);
            addDetail("Reward", `${ix.reward} SOL`);
            addDetail("Reward Lamports", ix.rewardLamports);

            addDetail(
                "Commit End Time",
                new Date(Number(ix.commitEndTime) * 1000).toLocaleString()
            );

            addDetail(
                "Reveal End Time",
                new Date(Number(ix.revealEndTime) * 1000).toLocaleString()
            );
        }

        if (
            ix.args &&
            !["Create Question", "Commit Vote"].includes(ix.instruction)
        ) {
            ix.args.forEach(arg => {
                const label = arg.name
                    .split("_")
                    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                    .join(" ");

                let value = Array.isArray(arg.value)
                    ? arg.value.join(", ")
                    : String(arg.value);

                if (
                    (ix.programId === PREDICTSOL_DEVNET_PROGRAM_ID ||
                    ix.programId === PREDICTSOL_MAINNET_PROGRAM_ID) &&
                    ix.instruction === "Buy Positions With Fee" &&
                    arg.name === "lamports"
                ) {
                    const whole = arg.value / 1000000000n;
                    const fraction = arg.value % 1000000000n;

                    addDetail("Amount", `${whole}.${fraction.toString().padStart(9, "0")} SOL`);
                }

                const isSolZaarAmount =
                    (ix.programId === SOLZAAR_DEVNET_PROGRAM_ID ||
                    ix.programId === SOLZAAR_MAINNET_PROGRAM_ID) &&
                    (
                        (["Create Product", "Update Product"].includes(ix.instruction) &&
                            arg.name === "price") ||
                        (ix.instruction === "Create Purchase Offer" &&
                            arg.name === "unit_price")
                    );

                const isEscrowAmount =
                    (ix.programId === SOLZAAR_ESCROW_DEVNET_PROGRAM_ID ||
                    ix.programId === SOLZAAR_ESCROW_MAINNET_PROGRAM_ID) &&
                    (
                        (ix.instruction === "Create Escrow" &&
                            ["reference_amount", "required_deposit_a", "required_deposit_b"].includes(arg.name)) ||
                        (ix.instruction === "Deposit" &&
                            arg.name === "amount") ||
                        (ix.instruction === "Suggest Finalization" &&
                            ["payout_a", "payout_b", "proposed_donation"].includes(arg.name))
                    );

                if ((isSolZaarAmount || isEscrowAmount) && typeof arg.value === "bigint") {
                    const whole = arg.value / 1000000000n;
                    const fraction = arg.value % 1000000000n;

                    value = `${whole}.${fraction.toString().padStart(9, "0")} SOL (${arg.value} lamports)`;
                }

                addDetail(label, value);
            });
        }

        ix.accounts.forEach((account, index) => {
            const permissions = [
                account.signer ? "Signer" : "Non-signer",
                account.writable ? "Writable" : "Read-only"
            ].join(", ");

            addDetail(
                account.name || `Account #${index + 1}`,
                `${account.address}\n${permissions}`
            );
        });

        addDetail("Raw Data (Hex)", ix.data);

        card.appendChild(details);
        container.appendChild(card);
    });
}

function displayTransactionDetails(details) {
    document.getElementById("tx-version").textContent =
        details.version === "legacy" ? "Legacy" : `v${details.version}`;

    document.getElementById("tx-fee-payer").textContent = details.feePayer;

    document.getElementById("tx-blockhash").textContent = details.blockhash;

    document.getElementById("tx-signers").textContent =
        details.signerDetails.map(signer => {
            const status = !signer.hasSignature
                ? "Unsigned"
                : signer.valid
                    ? "Signed"
                    : "Invalid";

            return `${signer.address} (${status})`;
        }).join("\n");

    document.getElementById("tx-signature-status").textContent =
        details.hasInvalidSignature
            ? "Invalid Signature"
            : details.signatureValid
                ? "Fully Signed"
                : details.hasSignature
                    ? "Partially Signed"
                    : "Unsigned";

    document.getElementById("tx-instructions").textContent = details.instructions.length;

    document.getElementById("tx-verification").textContent = details.verification.passed
        ? "Passed"
        : `Failed\n${details.verification.errors.join("\n")}`;
    displayInstructions(details.instructions);
}

async function signVerifiedTransaction(value, file, privateKey) {
    const details = await decodeTransaction(value);

    if (file && privateKey?.trim()) {
        throw new Error("Please use only one signing method.");
    }

    let secretKey;

    try {
        if (file) {
            const keyData = JSON.parse(await file.text());

            try {
                if (
                    !Array.isArray(keyData) ||
                    keyData.length !== 64 ||
                    !keyData.every(byte =>
                        Number.isInteger(byte) && byte >= 0 && byte <= 255
                    )
                ) {
                    throw new Error("Invalid Solana keypair file.");
                }

                secretKey = Uint8Array.from(keyData);
            } finally {
                if (Array.isArray(keyData)) {
                    keyData.fill(0);
                }
            }
        } else if (privateKey?.trim()) {
            try {
                secretKey = bs58.decode(privateKey.trim());
            } catch {
                throw new Error("Invalid Base58 private key.");
            }

            if (secretKey.length !== 64) {
                throw new Error("Invalid Solana private key length.");
            }
        } else {
            throw new Error("Please provide a keypair file or private key.");
        }

        const keypair = await Keypair.fromSecretKey(secretKey);

        const signerIndex = details.signerDetails.findIndex(
            signer => signer.address === keypair.publicKey.toBase58()
        );

        if (signerIndex === -1) {
          throw new Error("Keypair does not match any required signer.");
        }

        const transaction = VersionedTransaction.deserialize(
            decodeBase64(value)
        );

        const existingSignatures = transaction.signatures.map(
            signature => Uint8Array.from(signature)
        );

        await transaction.sign([keypair]);

        for (let index = 0; index < existingSignatures.length; index++) {
            if (index === signerIndex) continue;

            const signature = existingSignatures[index];

            if (
                signature.some(byte => byte !== 0) &&
                signature.some((byte, offset) =>
                    byte !== transaction.signatures[index][offset]
                )
            ) {
                throw new Error("An existing signature was modified.");
            }
        }

        const bytes = await transaction.serialize();

        return btoa(String.fromCharCode(...bytes));
    } finally {
        secretKey?.fill(0);
    }
}

async function broadcastTransaction(value) {
    const connection = await getVerifiedConnection();

    const signature = await connection.sendRawTransaction(
        decodeBase64(value),
        {
            skipPreflight: false,
            preflightCommitment: "confirmed",
            maxRetries: 3
        }
    );

    return signature;
}

async function waitForConfirmation(signature) {
    const connection = await getVerifiedConnection();

    for (let attempt = 0; attempt < 30; attempt++) {
        const result = await connection.getSignatureStatuses(
            [signature],
            { searchTransactionHistory: true }
        );

        const status = result.value[0];

        if (status?.err) {
            throw new Error("Transaction execution failed.");
        }

        if (
            status?.confirmationStatus === "confirmed" ||
            status?.confirmationStatus === "finalized"
        ) {
            return status.confirmationStatus;
        }

        await new Promise(resolve => setTimeout(resolve, 2000));
    }

    return "unknown";
}

verifyInput.addEventListener("input", () => {
    verifyBtn.disabled = !verifyInput.value.trim();
    resetTransactionDetails();

    verifiedTransaction = null;
    signInput.value = "";
    keypairFile.value = "";
    keypairFile.disabled = true;
    privateKeyInput.value = "";
    privateKeyInput.disabled = true;
    signBtn.disabled = true;
    signedOutput.value = "";
    broadcastInput.value = "";
    broadcastBtn.disabled = true;
    broadcastSignature.textContent = "—";
    broadcastStatus.textContent = "—";
    copySignedBtn.disabled = true;
});

verifyBtn.addEventListener("click", async () => {
    const value = verifyInput.value;

    verifiedTransaction = null;
    signInput.value = "";
    keypairFile.value = "";
    privateKeyInput.value = "";
    keypairFile.disabled = true;
    privateKeyInput.disabled = true;

    updateSignButton();
    resetSigningResult();
    resetTransactionDetails();
    verifyBtn.disabled = true;
    verifyInput.disabled = true;
    networkSelect.disabled = true;
    signInput.disabled = true;

    try {
        const details = await decodeTransaction(value);

        verifiedTransaction = value.trim();
        signInput.value = verifiedTransaction;
        keypairFile.disabled = false;
        privateKeyInput.disabled = false;

        broadcastInput.value = verifiedTransaction;
        broadcastBtn.disabled = false;
        broadcastStatus.textContent = "Ready to broadcast";
        displayTransactionDetails(details);
    } catch (error) {
        alert(`Unable to decode transaction: ${error.message}`);
    } finally {
        verifyInput.disabled = false;
        networkSelect.disabled = false;
        verifyBtn.disabled = !verifyInput.value.trim();
        signInput.disabled = false;
    }
});

signInput.addEventListener("input", () => {
    verifiedTransaction = null;

    verifyInput.value = "";
    verifyBtn.disabled = true;
    resetTransactionDetails();

    keypairFile.value = "";
    privateKeyInput.value = "";

    const hasTransaction = Boolean(signInput.value.trim());

    keypairFile.disabled = !hasTransaction;
    privateKeyInput.disabled = !hasTransaction;

    resetSigningResult();
    updateSignButton();
});

function resetSigningResult() {
    signedOutput.value = "";
    broadcastInput.value = verifiedTransaction || "";
    broadcastBtn.disabled = !verifiedTransaction;
    broadcastSignature.textContent = "—";
    broadcastStatus.textContent = verifiedTransaction
        ? "Ready to broadcast"
        : "—";
    copySignedBtn.disabled = true;
}

function updateSignButton() {
    signBtn.disabled = !signInput.value.trim() ||
        (!keypairFile.files.length && !privateKeyInput.value.trim());
}

keypairFile.addEventListener("change", () => {
    if (keypairFile.files.length) {
        privateKeyInput.value = "";
    }

    updateSignButton();
    resetSigningResult();
});

privateKeyInput.addEventListener("input", () => {
    if (privateKeyInput.value.trim()) {
        keypairFile.value = "";
    }

    updateSignButton();
    resetSigningResult();
});

signBtn.addEventListener("click", async () => {
    const file = keypairFile.files[0];
    const privateKey = privateKeyInput.value.trim();

    if (!signInput.value.trim() || (!file && !privateKey)) return;

    if (selectedNetwork === "mainnet" && !window.confirm(
      "You are about to sign a Mainnet transaction involving real SOL. Continue?"
    )) {
      return;
    }

    signBtn.disabled = true;
    signInput.disabled = true;
    keypairFile.disabled = true;
    privateKeyInput.disabled = true;
    privateKeyInput.value = "";
    verifyBtn.disabled = true;
    verifyInput.disabled = true;
    networkSelect.disabled = true;

    resetSigningResult();
    broadcastBtn.disabled = true;

    try {
        const result = await signVerifiedTransaction(
            signInput.value,
            file,
            privateKey
        );

        const details = await decodeTransaction(result);

        signedOutput.value = result;
        copySignedBtn.disabled = false;

        displayTransactionDetails(details);

        verifiedTransaction = result;
        signInput.value = result;
        broadcastInput.value = result;
        broadcastBtn.disabled = false;
        broadcastStatus.textContent = "Ready to broadcast";
    } catch (error) {
        alert(`Unable to sign transaction: ${error.message}`);
    } finally {
        keypairFile.value = "";
        privateKeyInput.value = "";
        signInput.disabled = false;
        keypairFile.disabled = !signInput.value.trim();
        privateKeyInput.disabled = !signInput.value.trim();
        verifyInput.disabled = false;
        networkSelect.disabled = false;
        verifyBtn.disabled = !verifyInput.value.trim();
        broadcastBtn.disabled = !broadcastInput.value.trim();
        updateSignButton();
    }
});

copySignedBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(signedOutput.value);
});

broadcastInput.readOnly = true;
rpcInput.value = getNetwork().rpcUrl;
rpcInput.readOnly = true;

broadcastBtn.addEventListener("click", async () => {
    if (selectedNetwork === "mainnet" && !window.confirm(
      "Broadcast this transaction to Solana Mainnet? This may spend real SOL and cannot be reversed once executed."
    )) {
      return;
    }

    broadcastBtn.disabled = true;
    verifyBtn.disabled = true;
    verifyInput.disabled = true;
    networkSelect.disabled = true;
    signBtn.disabled = true;
    keypairFile.disabled = true;
    privateKeyInput.disabled = true;
    signInput.disabled = true;
    broadcastStatus.textContent = "Broadcasting...";

    let signature = null;

    try {
        signature = await broadcastTransaction(broadcastInput.value);

        broadcastSignature.textContent = signature;
        broadcastStatus.textContent = "Submitted. Waiting for confirmation...";

        const status = await waitForConfirmation(signature);

        broadcastStatus.textContent = status === "unknown"
            ? "Submitted. Confirmation not yet known."
            : `Transaction ${status}.`;
    } catch (error) {
        broadcastStatus.textContent = signature
            ? `Submitted. ${error.message}`
            : `Submission not confirmed: ${error.message}`;
    } finally {
        verifyInput.disabled = false;
        networkSelect.disabled = false;
        verifyBtn.disabled = !verifyInput.value.trim();
        signInput.disabled = false;
        keypairFile.disabled = !signInput.value.trim();
        privateKeyInput.disabled = !signInput.value.trim();
        broadcastBtn.disabled = !broadcastInput.value.trim();
        updateSignButton();
    }
});

showTab("verify");
networkSelect.addEventListener("change", () => {
    if (!Object.hasOwn(NETWORKS, networkSelect.value)) {
        networkSelect.value = selectedNetwork;
        return;
    }

    selectedNetwork = networkSelect.value;
    rpcInput.value = getNetwork().rpcUrl;

    verifyInput.value = "";
    verifyInput.dispatchEvent(new Event("input"));
});
