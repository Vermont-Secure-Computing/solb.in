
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

const DEVNET_RPC_URL = "https://api.devnet.solana.com";
const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

const TRUTH_DEVNET_PROGRAM_ID =  "jQkyaTq7X9YphoWizETjJf1c1mAZzQPV5iR7afHk5s1";

const TRUTH_MAINNET_PROGRAM_ID = "A1TH3GZoz6QV4wPECMH2r3tnV3wEWvEtwZwGnfP3U6RX";

const SOLBETX_DEVNET_PROGRAM_ID = "B8XxuJynFpSVkuYumB6mXFxHEkDvdddavCudCHH7NJWM";
const PLACE_BET_DISCRIMINATOR = [222, 62, 67, 220, 63, 166, 126, 33];
const PLACE_BET_ACCOUNTS = [
    "Betting Question",
    "Bettor Account",
    "User",
    "Betting Vault",
    "Truth Network Question",
    "Truth Network Vault",
    "System Program"
];

//const TRUTH_DEVNET_PROGRAM_ID = "jQkyaTq7X9YphoWizETjJf1c1mAZzQPV5iR7afHk5s1";
const COMMIT_VOTE_DISCRIMINATOR = [134, 97, 90, 126, 91, 66, 16, 26];
const COMMIT_VOTE_ACCOUNTS = [
    "Question",
    "Voter Record",
    "User Record",
    "Voter",
    "System Program"
];
const JOIN_NETWORK_DISCRIMINATOR = [246, 184, 107, 68, 39, 172, 8, 30];
const JOIN_NETWORK_ACCOUNTS = [
    "Global State",
    "User Record",
    "Membership Record",
    "Invite",
    "User",
    "System Program"
];
const CREATE_QUESTION_DISCRIMINATOR = [222, 74, 49, 30, 160, 220, 179, 27];
const CREATE_QUESTION_ACCOUNTS = [
    "Question Counter",
    "Question",
    "Vault",
    "Asker",
    "System Program"
];

const tabs = document.querySelectorAll(".tab");
const sections = document.querySelectorAll(".tab-content");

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

let signedTransaction = null;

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

async function verifyPlaceBet(ix, message) {
    const errors = [];
    const accounts = ix.accounts;

    const [
        bettingQuestion,
        bettorAccount,
        user,
        vault,
        truthQuestion,
        truthVault,
        systemProgram
    ] = accounts;

    const expectedPermissions = [
        [false, true],
        [false, true],
        [true, true],
        [false, true],
        [false, false],
        [false, true],
        [false, false],
    ];

    accounts.forEach((account, index) => {
        const [signer, writable] = expectedPermissions[index];

        if (account.signer !== signer || account.writable !== writable) {
            errors.push(`Invalid permissions: ${account.name}`);
        }
    });

    if (user.address !== message.staticAccountKeys[0].toBase58()) {
        errors.push("User does not match the fee payer.");
    }

    if (message.header.numRequiredSignatures !== 1) {
        errors.push("Unexpected number of required signers.");
    }

    if (systemProgram.address !== SystemProgram.programId.toBase58()) {
        errors.push("Invalid System Program address.");
    }

    if (BigInt(ix.lamports) < 10000000n) {
        errors.push("Bet amount is below the minimum of 0.01 SOL.");
    }

    const programId = new PublicKey(SOLBETX_DEVNET_PROGRAM_ID);
    const questionKey = new PublicKey(bettingQuestion.address);
    const userKey = new PublicKey(user.address);
    const encoder = new TextEncoder();

    const [expectedBettor] = await PublicKey.findProgramAddress(
        [
            encoder.encode("bettor"),
            userKey.toBytes(),
            questionKey.toBytes()
        ],
        programId
    );

    const [expectedVault] = await PublicKey.findProgramAddress(
        [
            encoder.encode("bet_vault"),
            questionKey.toBytes()
        ],
        programId
    );

    if (bettorAccount.address !== expectedBettor.toBase58()) {
        errors.push("Invalid Bettor Account PDA.");
    }

    if (vault.address !== expectedVault.toBase58()) {
        errors.push("Invalid Betting Vault PDA.");
    }

    return {
        passed: errors.length === 0,
        errors
    };
}

async function verifyCommitVote(ix, message) {
    const errors = [];
    const accounts = ix.accounts;

    const [
        question,
        voterRecord,
        userRecord,
        voter,
        systemProgram
    ] = accounts;

    const expectedPermissions = [
        [false, true],
        [false, true],
        [false, false],
        [true, true],
        [false, false]
    ];

    accounts.forEach((account, index) => {
        const [signer, writable] = expectedPermissions[index];

        if (account.signer !== signer || account.writable !== writable) {
            errors.push(`Invalid permissions: ${account.name}`);
        }
    });

    if (voter.address !== message.staticAccountKeys[0].toBase58()) {
        errors.push("Voter does not match the fee payer.");
    }

    if (message.header.numRequiredSignatures !== 1) {
        errors.push("Unexpected number of required signers.");
    }

    if (systemProgram.address !== SystemProgram.programId.toBase58()) {
        errors.push("Invalid System Program address.");
    }

    const programId = new PublicKey(TRUTH_DEVNET_PROGRAM_ID);
    const questionKey = new PublicKey(question.address);
    const voterKey = new PublicKey(voter.address);
    const encoder = new TextEncoder();

    const [expectedVoterRecord] = await PublicKey.findProgramAddress(
        [
            encoder.encode("vote"),
            voterKey.toBytes(),
            questionKey.toBytes()
        ],
        programId
    );

    const [expectedUserRecord] = await PublicKey.findProgramAddress(
        [
            encoder.encode("user_record"),
            voterKey.toBytes()
        ],
        programId
    );

    if (voterRecord.address !== expectedVoterRecord.toBase58()) {
        errors.push("Invalid Voter Record PDA.");
    }

    if (userRecord.address !== expectedUserRecord.toBase58()) {
        errors.push("Invalid User Record PDA.");
    }

    return {
        passed: errors.length === 0,
        errors
    };
}

async function verifyCreateQuestion(ix, message) {
    const errors = [];

    const [
        questionCounter,
        question,
        vault,
        asker,
        systemProgram
    ] = ix.accounts;

    const expectedPermissions = [
        [false, true],
        [false, true],
        [false, true],
        [true, true],
        [false, false]
    ];

    ix.accounts.forEach((account, index) => {
        const [signer, writable] = expectedPermissions[index];

        if (account.signer !== signer || account.writable !== writable) {
            errors.push(`Invalid permissions: ${account.name}`);
        }
    });

    if (asker.address !== message.staticAccountKeys[0].toBase58()) {
        errors.push("Asker does not match the fee payer.");
    }

    if (message.header.numRequiredSignatures !== 1) {
        errors.push("Unexpected number of required signers.");
    }

    if (systemProgram.address !== SystemProgram.programId.toBase58()) {
        errors.push("Invalid System Program address.");
    }

    if (ix.programId !== TRUTH_DEVNET_PROGRAM_ID) {
        errors.push("Unsupported network.");
    }

    if (ix.questionText.trim().length < 10) {
        errors.push("Question is too short.");
    }

    if (BigInt(ix.rewardLamports) < 50000000n) {
        errors.push("Minimum reward is 0.05 SOL.");
    }

    const commitEnd = BigInt(ix.commitEndTime);
    const revealEnd = BigInt(ix.revealEndTime);
    const now = BigInt(Math.floor(Date.now() / 1000));

    if (commitEnd <= now || revealEnd <= commitEnd) {
        errors.push("Invalid voting timeframe.");
    }

    if (errors.length) {
        return { passed: false, errors };
    }

    const programId = new PublicKey(ix.programId);
    const askerKey = new PublicKey(asker.address);
    const questionKey = new PublicKey(question.address);
    const encoder = new TextEncoder();

    const [expectedCounter] = await PublicKey.findProgramAddress(
        [
            encoder.encode("question_counter"),
            askerKey.toBytes()
        ],
        programId
    );

    const [expectedVault] = await PublicKey.findProgramAddress(
        [
            encoder.encode("vault"),
            questionKey.toBytes()
        ],
        programId
    );

    if (questionCounter.address !== expectedCounter.toBase58()) {
        errors.push("Invalid Question Counter PDA.");
    }

    if (vault.address !== expectedVault.toBase58()) {
        errors.push("Invalid Vault PDA.");
    }

    if (errors.length) {
        return { passed: false, errors };
    }

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");

    if (await connection.getGenesisHash() !== DEVNET_GENESIS_HASH) {
        throw new Error("RPC network mismatch.");
    }

    const counterAccount = await connection.getAccountInfo(
        expectedCounter
    );

    if (!counterAccount) {
        errors.push("Question Counter is not initialized.");
        return { passed: false, errors };
    }

    if (counterAccount.owner.toBase58() !== ix.programId) {
        errors.push("Invalid Question Counter owner.");
        return { passed: false, errors };
    }

    const data = counterAccount.data;
    const discriminator = [91, 17, 149, 190, 211, 154, 240, 18];

    if (
        data.length < 48 ||
        !discriminator.every((byte, index) => data[index] === byte)
    ) {
        errors.push("Invalid Question Counter account data.");
        return { passed: false, errors };
    }

    const counterAsker = new PublicKey(data.slice(8, 40));

    if (counterAsker.toBase58() !== asker.address) {
        errors.push("Question Counter asker mismatch.");
    }

    const countBytes = data.slice(40, 48);

    const [expectedQuestion] = await PublicKey.findProgramAddress(
        [
            encoder.encode("question"),
            askerKey.toBytes(),
            countBytes
        ],
        programId
    );

    if (question.address !== expectedQuestion.toBase58()) {
        errors.push("Invalid Question PDA.");
    }

    return {
        passed: errors.length === 0,
        errors
    };
}

async function verifyJoinNetwork(ix, message) {
    const errors = [];
    const accounts = ix.accounts;

    const [
        globalState,
        userRecord,
        membershipRecord,
        invite,
        user,
        systemProgram
    ] = accounts;

    const expectedPermissions = [
        [false, true],
        [false, true],
        [false, true],
        [false, false],
        [true, true],
        [false, false]
    ];

    accounts.forEach((account, index) => {
        const [signer, writable] = expectedPermissions[index];

        if (account.signer !== signer || account.writable !== writable) {
            errors.push(`Invalid permissions: ${account.name}`);
        }
    });

    if (user.address !== message.staticAccountKeys[0].toBase58()) {
        errors.push("User does not match the fee payer.");
    }

    if (message.header.numRequiredSignatures !== 1) {
        errors.push("Unexpected number of required signers.");
    }

    if (systemProgram.address !== SystemProgram.programId.toBase58()) {
        errors.push("Invalid System Program address.");
    }

    const programId = new PublicKey(ix.programId);
    const userKey = new PublicKey(user.address);
    const encoder = new TextEncoder();

    const [expectedGlobalState] = await PublicKey.findProgramAddress(
        [encoder.encode("global_state")],
        programId
    );

    const [expectedUserRecord] = await PublicKey.findProgramAddress(
        [
            encoder.encode("user_record"),
            userKey.toBytes()
        ],
        programId
    );

    const [expectedMembershipRecord] = await PublicKey.findProgramAddress(
        [
            encoder.encode("membership"),
            userKey.toBytes()
        ],
        programId
    );

    const [expectedInvite] = await PublicKey.findProgramAddress(
        [
            encoder.encode("invite"),
            userKey.toBytes()
        ],
        programId
    );

    if (globalState.address !== expectedGlobalState.toBase58()) {
        errors.push("Invalid Global State PDA.");
    }

    if (userRecord.address !== expectedUserRecord.toBase58()) {
        errors.push("Invalid User Record PDA.");
    }

    if (membershipRecord.address !== expectedMembershipRecord.toBase58()) {
        errors.push("Invalid Membership Record PDA.");
    }

    if (
        invite.address !== ix.programId &&
        invite.address !== expectedInvite.toBase58()
    ) {
        errors.push("Invalid Invite account.");
    }

    return {
        passed: errors.length === 0,
        errors
    };
}

async function decodeInstructions(message) {
    const accountKeys = message.staticAccountKeys;

    if (message.addressTableLookups?.length) {
        throw new Error("Address lookup tables are not supported yet.");
    }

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

        const details = {
            index: index + 1,
            programId: programId.toBase58(),
            program: "Unknown Program",
            instruction: "Unknown Instruction",
            accounts,
            data: Array.from(data, byte =>
                byte.toString(16).padStart(2, "0")
            ).join("")
        };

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

        // Truth.it
        if (
            details.programId === TRUTH_DEVNET_PROGRAM_ID ||
            details.programId === TRUTH_MAINNET_PROGRAM_ID
        ) {
            details.program = details.programId === TRUTH_DEVNET_PROGRAM_ID
                ? "Truth Network (Devnet)"
                : "Truth Network (Mainnet)";

            const isCreateQuestion = CREATE_QUESTION_DISCRIMINATOR.every(
                (byte, index) => data[index] === byte
            );

            if (isCreateQuestion) {
                if (data.length < 36) {
                    throw new Error("Invalid Create Question instruction data.");
                }

                if (accounts.length !== 5) {
                    throw new Error("Invalid Create Question account count.");
                }

                const view = new DataView(
                    data.buffer,
                    data.byteOffset,
                    data.byteLength
                );

                const textLength = view.getUint32(8, true);

                if (data.length !== 36 + textLength) {
                    throw new Error("Invalid question text length.");
                }

                const offset = 12 + textLength;
                const reward = view.getBigUint64(offset, true);
                const commitEndTime = view.getBigInt64(offset + 8, true);
                const revealEndTime = view.getBigInt64(offset + 16, true);

                details.instruction = "Create Question";

                details.questionText = new TextDecoder("utf-8", {
                    fatal: true
                }).decode(data.slice(12, offset));

                details.rewardLamports = reward.toString();
                details.reward = `${reward / 1000000000n}.${(reward % 1000000000n)
                    .toString().padStart(9, "0")}`;

                details.commitEndTime = commitEndTime.toString();
                details.revealEndTime = revealEndTime.toString();

                accounts.forEach((account, index) => {
                    account.name = CREATE_QUESTION_ACCOUNTS[index];
                });
                details.verification = await verifyCreateQuestion(details, message);
            }

            const isJoinNetwork = JOIN_NETWORK_DISCRIMINATOR.every(
                (byte, index) => data[index] === byte
            );

            if (isJoinNetwork) {
                if (data.length !== 8) {
                    throw new Error("Invalid Join Network instruction data.");
                }

                if (accounts.length !== 6) {
                    throw new Error("Invalid Join Network account count.");
                }

                details.instruction = "Join Network";

                accounts.forEach((account, index) => {
                    account.name = JOIN_NETWORK_ACCOUNTS[index];
                });

                if (accounts[3].address === details.programId) {
                    accounts[3].name = "Invite (Not Provided)";
                }

                details.verification = await verifyJoinNetwork(details, message);
            }

            const isCommitVote = COMMIT_VOTE_DISCRIMINATOR.every(
                (byte, index) => data[index] === byte
            );

            if (isCommitVote) {
                if (data.length !== 40) {
                    throw new Error("Invalid Commit Vote instruction data.");
                }

                if (accounts.length !== 5) {
                    throw new Error("Invalid Commit Vote account count.");
                }

                details.instruction = "Commit Vote";

                details.commitment = Array.from(
                    data.slice(8),
                    byte => byte.toString(16).padStart(2, "0")
                ).join("");

                accounts.forEach((account, index) => {
                    account.name = COMMIT_VOTE_ACCOUNTS[index];
                });

                details.verification = await verifyCommitVote(details, message);
            }
        }

        // SolBetX -- Place Bet
        if (details.programId === SOLBETX_DEVNET_PROGRAM_ID) {
          details.program = "SolBetX (Devnet)";

          const isPlaceBet = PLACE_BET_DISCRIMINATOR.every(
            (byte, index) => data[index] === byte
          );

          if (isPlaceBet) {
              if (data.length !== 17) {
                  throw new Error("Invalid Place Bet instruction data.");
              }

              if (accounts.length !== 7) {
                  throw new Error("Invalid Place Bet account count.");
              }

                if (data[16] !== 0 && data[16] !== 1) {
                  throw new Error("Invalid betting option");
              }

              const view = new DataView(
                  data.buffer,
                  data.byteOffset,
                  data.byteLength
              );

              const lamports = view.getBigUint64(8, true);
              const whole = lamports / 1000000000n;
              const fraction = lamports % 1000000000n;

              details.instruction = "Place Bet";
              details.betOption = data[16] === 1 ? "Option 1" : "Option 2";
              details.lamports = lamports.toString();
              details.amount = `${whole}.${fraction.toString().padStart(9, "0")}`;

              accounts.forEach((account, index) => {
                  account.name = PLACE_BET_ACCOUNTS[index];
              });

              details.verification = await verifyPlaceBet(details, message);
          }
        }

        return details;
    }));
}

function verifyTransaction(message, instructions) {
    const errors = [];

    if (instructions.length !== 1) {
        errors.push("Expected exactly one instruction.");
        return { passed: false, errors };
    }

    const ix = instructions[0];

    const instructionAccounts = ix.accounts.map(account => account.address);

    if (new Set(instructionAccounts).size !== instructionAccounts.length) {
        errors.push("Duplicate instruction accounts.");
    }

    if (ix.programId !== TRUTH_DEVNET_PROGRAM_ID) {
        errors.push("Unexpected program ID.");
    }

    if (!["Commit Vote", "Join Network", "Create Question"].includes(ix.instruction)) {
        errors.push("Unsupported instruction.");
    }

    if (!ix.verification?.passed) {
        errors.push("Local account checks failed.");
    }

    const accountKeys = message.staticAccountKeys.map(
        key => key.toBase58()
    );

    const expectedAccounts = new Set([
        ix.programId,
        ...ix.accounts.map(account => account.address)
    ]);

    if (
        accountKeys.length !== expectedAccounts.size ||
        new Set(accountKeys).size !== accountKeys.length ||
        accountKeys.some(address => !expectedAccounts.has(address))
    ) {
        errors.push("Unexpected or duplicate transaction accounts.");
    }

    const programIndex = accountKeys.indexOf(ix.programId);

    if (
        programIndex === -1 ||
        message.isAccountSigner(programIndex) ||
        message.isAccountWritable(programIndex)
    ) {
        errors.push("Invalid program account permissions.");
    }

    return {
        passed: errors.length === 0,
        errors
    };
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

    const hasSignature = transaction.signatures.some(
        signature => signature.some(byte => byte !== 0)
    );

    let signatureValid = false;

    if (hasSignature) {
        const publicKey = await crypto.subtle.importKey(
            "raw",
            accountKeys[0].toBytes(),
            { name: "Ed25519" },
            false,
            ["verify"]
        );

        signatureValid = await crypto.subtle.verify(
            { name: "Ed25519" },
            publicKey,
            transaction.signatures[0],
            await message.serialize()
        );
    }

    const instructions = await decodeInstructions(message);
    const verification = verifyTransaction(message, instructions);

    return {
        version: transaction.version,
        feePayer: accountKeys[0].toBase58(),
        blockhash: message.recentBlockhash,
        signers: accountKeys
            .slice(0, requiredSignatures)
            .map(key => key.toBase58()),
        hasSignature,
        signatureValid,
        instructions,
        verification
    };
}

async function verifyTransactionOnChain(value) {
    const details = await decodeTransaction(value);

    if (!details.verification.passed) {
        throw new Error("Transaction checks failed.");
    }

    const transaction = VersionedTransaction.deserialize(
        decodeBase64(value)
    );

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");

    const genesisHash = await connection.getGenesisHash();

    if (genesisHash !== DEVNET_GENESIS_HASH) {
        throw new Error("RPC network mismatch. Expected Devnet.");
    }

    const blockhash = await connection.isBlockhashValid(
        transaction.message.recentBlockhash,
        "confirmed"
    );

    if (blockhash.value !== true) {
        throw new Error("Transaction blockhash has expired. Generate a new transaction.");
    }

    const fee = await connection.getFeeForMessage(
        transaction.message,
        "confirmed"
    );

    if (fee.value === null) {
        throw new Error("Unable to calculate transaction fee.");
    }

    const simulation = await connection.simulateTransaction(
        transaction,
        {
            sigVerify: false,
            replaceRecentBlockhash: false,
            commitment: "confirmed"
        }
    );

    if (simulation.value.err) {
        throw new Error(
            `Simulation failed: ${JSON.stringify(
                simulation.value.err,
                (_, value) => typeof value === "bigint"
                    ? value.toString()
                    : value
            )}`
        );
    }

    return {
        network: "Devnet",
        fee: fee.value.toString(),
        unitsConsumed: simulation.value.unitsConsumed?.toString() ?? "Unknown"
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
        "tx-verification",
        "tx-rpc-verification"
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

        if (ix.verification !== undefined) {
            addDetail(
                "Local Account Checks",
                ix.verification.passed ? "Passed" : "Failed"
            );

            ix.verification.errors.forEach(error => {
                addDetail("Verification Error", error);
            });
        }

        card.appendChild(details);
        container.appendChild(card);
    });
}

function displayTransactionDetails(details) {
    document.getElementById("tx-version").textContent =
        details.version === "legacy" ? "Legacy" : `v${details.version}`;

    document.getElementById("tx-fee-payer").textContent = details.feePayer;

    document.getElementById("tx-blockhash").textContent = details.blockhash;

    document.getElementById("tx-signers").textContent = details.signers.join("\n");

    document.getElementById("tx-signature-status").textContent =
      !details.hasSignature
          ? "Unsigned"
          : details.signatureValid
              ? "Valid Signature"
              : "Invalid Signature";

    document.getElementById("tx-instructions").textContent = details.instructions.length;

    document.getElementById("tx-verification").textContent = details.verification.passed
        ? "Passed"
        : `Failed\n${details.verification.errors.join("\n")}`;
    displayInstructions(details.instructions);
}

async function signVerifiedTransaction(value, file, privateKey) {
    if (!verifiedTransaction || value.trim() !== verifiedTransaction) {
        throw new Error("Please verify the transaction first.");
    }

    const details = await decodeTransaction(value);

    if (!details.verification.passed) {
        throw new Error("Transaction checks failed.");
    }

    if (details.hasSignature) {
        throw new Error("Transaction already contains a signature.");
    }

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

        if (keypair.publicKey.toBase58() !== details.feePayer) {
            throw new Error("Keypair does not match the required signer.");
        }

        await verifyTransactionOnChain(value);

        const transaction = VersionedTransaction.deserialize(
            decodeBase64(value)
        );

        await transaction.sign([keypair]);

        const bytes = await transaction.serialize();

        return btoa(String.fromCharCode(...bytes));
    } finally {
        secretKey?.fill(0);
    }
}

async function broadcastTransaction(value) {
    if (!signedTransaction || value.trim() !== signedTransaction) {
        throw new Error("Please sign the transaction first.");
    }

    const details = await decodeTransaction(value);

    if (!details.verification.passed || !details.hasSignature) {
        throw new Error("Invalid signed transaction.");
    }

    const connection = new Connection(DEVNET_RPC_URL, "confirmed");

    if (await connection.getGenesisHash() !== DEVNET_GENESIS_HASH) {
        throw new Error("RPC network mismatch.");
    }

    const validity = await connection.isBlockhashValid(
        details.blockhash,
        "confirmed"
    );

    if (!validity.value) {
        throw new Error("Transaction expired. Generate a new transaction.");
    }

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
    const connection = new Connection(DEVNET_RPC_URL, "confirmed");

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
    signedTransaction = null;
    broadcastInput.value = "";
    broadcastBtn.disabled = true;
    broadcastSignature.textContent = "—";
    broadcastStatus.textContent = "—";
    copySignedBtn.disabled = true;
});

verifyBtn.addEventListener("click", async () => {
    const value = verifyInput.value;

    resetTransactionDetails();
    verifyBtn.disabled = true;
    verifyInput.disabled = true;

    try {
        const details = await decodeTransaction(value);
        const rpcStatus = document.getElementById("tx-rpc-verification");

        if (details.verification.passed) {
            rpcStatus.textContent = "Checking Devnet...";

            try {
                const result = await verifyTransactionOnChain(value);
                if (!details.hasSignature) {
                    verifiedTransaction = value.trim();
                    signInput.value = verifiedTransaction;
                    keypairFile.disabled = false;
                    privateKeyInput.disabled = false;
                }

                rpcStatus.textContent = [
                    "Passed",
                    `Network: ${result.network}`,
                    `Network Fee: ${result.fee} lamports`,
                    `Compute Units: ${result.unitsConsumed}`
                ].join("\n");
            } catch (error) {
                rpcStatus.textContent = `Failed\n${error.message}`;
            }
        } else {
            rpcStatus.textContent = "Skipped: Transaction checks failed.";
        }
        displayTransactionDetails(details);
    } catch (error) {
        alert(`Unable to decode transaction: ${error.message}`);
    } finally {
        verifyInput.disabled = false;
        verifyBtn.disabled = !verifyInput.value.trim();
    }
});

signInput.readOnly = true;

function resetSigningResult() {
    signedOutput.value = "";
    signedTransaction = null;
    broadcastInput.value = "";
    broadcastBtn.disabled = true;
    broadcastSignature.textContent = "—";
    broadcastStatus.textContent = "—";
    copySignedBtn.disabled = true;
}

function updateSignButton() {
    signBtn.disabled = !verifiedTransaction ||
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

    if (!file && !privateKey) return;

    signBtn.disabled = true;
    keypairFile.disabled = true;
    privateKeyInput.disabled = true;
    privateKeyInput.value = "";
    verifyBtn.disabled = true;
    verifyInput.disabled = true;

    resetSigningResult();

    try {
        signedOutput.value = await signVerifiedTransaction(
            signInput.value,
            file,
            privateKey
        );

        copySignedBtn.disabled = false;
        signedTransaction = signedOutput.value;
        broadcastInput.value = signedTransaction;
        broadcastBtn.disabled = false;
        broadcastSignature.textContent = "—";
        broadcastStatus.textContent = "Ready to broadcast";
    } catch (error) {
        alert(`Unable to sign transaction: ${error.message}`);
    } finally {
        keypairFile.value = "";
        privateKeyInput.value = "";
        keypairFile.disabled = !verifiedTransaction;
        privateKeyInput.disabled = !verifiedTransaction;
        verifyInput.disabled = false;
        verifyBtn.disabled = !verifyInput.value.trim();

        updateSignButton();
    }
});

copySignedBtn.addEventListener("click", async () => {
    await navigator.clipboard.writeText(signedOutput.value);
});

broadcastInput.readOnly = true;
rpcInput.value = DEVNET_RPC_URL;
rpcInput.readOnly = true;

broadcastBtn.addEventListener("click", async () => {
    broadcastBtn.disabled = true;
    verifyBtn.disabled = true;
    verifyInput.disabled = true;
    signBtn.disabled = true;
    keypairFile.disabled = true;
    privateKeyInput.disabled = true;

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
        verifyBtn.disabled = !verifyInput.value.trim();
        keypairFile.disabled = !verifiedTransaction;
        privateKeyInput.disabled = !verifiedTransaction;

        updateSignButton();
    }
});

showTab("verify");
