import { PublicKey } from "@solana/web3.js";

const SUPPORTED_IDL_TYPES = new Set([
    "u8", "u16", "u32", "u64", "i64",
    "bool", "string", "pubkey"
]);

const MAX_IDL_TYPE_DEPTH = 8;
const MAX_IDL_ARRAY_LENGTH = 1232;

function isSupportedIdlType(type, depth = 0) {
    if (depth > MAX_IDL_TYPE_DEPTH) {
        return false;
    }

    if (typeof type === "string") {
        return SUPPORTED_IDL_TYPES.has(type);
    }

    if (!type || typeof type !== "object" || Array.isArray(type)) {
        return false;
    }

    const keys = Object.keys(type);

    if (keys.length !== 1) {
        return false;
    }

    if (keys[0] === "option") {
        return isSupportedIdlType(type.option, depth + 1);
    }

    if (keys[0] === "vec") {
        return isSupportedIdlType(type.vec, depth + 1);
    }

    if (keys[0] === "array") {
        if (!Array.isArray(type.array) || type.array.length !== 2) {
            return false;
        }

        const [itemType, length] = type.array;

        return Number.isSafeInteger(length) &&
            length > 0 &&
            length <= MAX_IDL_ARRAY_LENGTH &&
            isSupportedIdlType(itemType, depth + 1);
    }

    return false;
}

function isValidIdlName(name) {
    return typeof name === "string" &&
        /^[a-zA-Z_][a-zA-Z0-9_]{0,127}$/.test(name);
}

export function validateCustomIdl(idl) {
    if (!idl || typeof idl !== "object" || Array.isArray(idl)) {
        throw new Error("Invalid IDL object.");
    }

    try {
        if (
            typeof idl.address !== "string" ||
            new PublicKey(idl.address).toBase58() !== idl.address
        ) {
            throw new Error();
        }
    } catch {
        throw new Error("Invalid IDL program address.");
    }

    if (!isValidIdlName(idl.metadata?.name)) {
        throw new Error("Invalid IDL program name.");
    }

    if (!Array.isArray(idl.instructions) || !idl.instructions.length) {
        throw new Error("IDL must contain at least one instruction.");
    }

    const instructionNames = new Set();
    const discriminators = new Set();

    for (const ix of idl.instructions) {
        if (!ix || !isValidIdlName(ix.name)) {
            throw new Error("Invalid instruction name.");
        }

        if (instructionNames.has(ix.name)) {
            throw new Error(`Duplicate instruction: ${ix.name}`);
        }

        instructionNames.add(ix.name);

        if (
            !Array.isArray(ix.discriminator) ||
            ix.discriminator.length !== 8 ||
            !ix.discriminator.every(byte =>
                Number.isInteger(byte) && byte >= 0 && byte <= 255
            )
        ) {
            throw new Error(`Invalid discriminator: ${ix.name}`);
        }

        const discriminator = ix.discriminator.join(",");

        if (discriminators.has(discriminator)) {
            throw new Error(`Duplicate discriminator: ${ix.name}`);
        }

        discriminators.add(discriminator);

        if (!Array.isArray(ix.accounts)) {
            throw new Error(`Invalid accounts: ${ix.name}`);
        }

        const accountNames = new Set();

        for (const account of ix.accounts) {
            if (
                !account ||
                !isValidIdlName(account.name) ||
                "accounts" in account
            ) {
                throw new Error(`Invalid or unsupported account: ${ix.name}`);
            }

            if (accountNames.has(account.name)) {
                throw new Error(`Duplicate account: ${ix.name}.${account.name}`);
            }

            accountNames.add(account.name);

            for (const field of ["signer", "writable", "optional"]) {
                if (field in account && typeof account[field] !== "boolean") {
                    throw new Error(`Invalid account flag: ${ix.name}.${account.name}`);
                }
            }

            if ("address" in account) {
                try {
                    if (
                        typeof account.address !== "string" ||
                        new PublicKey(account.address).toBase58() !== account.address
                    ) {
                        throw new Error();
                    }
                } catch {
                    throw new Error(`Invalid account address: ${ix.name}.${account.name}`);
                }
            }
        }

        if (!Array.isArray(ix.args)) {
            throw new Error(`Invalid arguments: ${ix.name}`);
        }

        const argumentNames = new Set();

        for (const arg of ix.args) {
            if (!arg || !isValidIdlName(arg.name)) {
                throw new Error(`Invalid argument name: ${ix.name}`);
            }

            if (argumentNames.has(arg.name)) {
                throw new Error(`Duplicate argument: ${ix.name}.${arg.name}`);
            }

            argumentNames.add(arg.name);

            if (!isSupportedIdlType(arg.type)) {
                throw new Error(`Unsupported argument type: ${ix.name}.${arg.name}`);
            }
        }
    }

    return true;
}

export function decodeIdlInstruction(idl, instructionData) {
    const data = new Uint8Array(instructionData);
    const view = new DataView(
        data.buffer,
        data.byteOffset,
        data.byteLength
    );

    const instruction = idl.instructions.find(ix =>
        Array.isArray(ix.discriminator) &&
        ix.discriminator.length === 8 &&
        ix.discriminator.every((byte, index) => data[index] === byte)
    );

    if (!instruction) {
        return null;
    }

    let offset = 8;

    function readBytes(length) {
        if (
            !Number.isSafeInteger(length) ||
            length < 0 ||
            length > data.length - offset
        ) {
            throw new Error("Invalid instruction data length.");
        }

        const bytes = data.slice(offset, offset + length);
        offset += length;
        return bytes;
    }

    function readType(type) {
        if (type === "u8") {
            return readBytes(1)[0];
        }

        if (type === "bool") {
            const value = readType("u8");

            if (value !== 0 && value !== 1) {
                throw new Error("Invalid boolean value.");
            }

            return value === 1;
        }

        if (type === "u32") {
            const position = offset;
            readBytes(4);
            return view.getUint32(position, true);
        }

        if (type === "u16") {
            const position = offset;
            readBytes(2);
            return view.getUint16(position, true);
        }

        if (type === "u64" || type === "i64") {
            const position = offset;
            readBytes(8);

            return type === "u64"
                ? view.getBigUint64(position, true)
                : view.getBigInt64(position, true);
        }

        if (type === "string") {
            const length = readType("u32");

            return new TextDecoder("utf-8", {
                fatal: true
            }).decode(readBytes(length));
        }

        if (type === "pubkey") {
            return new PublicKey(readBytes(32)).toBase58();
        }

        if (type?.option) {
            const tag = readType("u8");

            if (tag === 0) {
                return null;
            }

            if (tag !== 1) {
                throw new Error("Invalid option value.");
            }

            return readType(type.option);
        }

        if (type?.vec) {
            const length = readType("u32");

            if (length > data.length - offset) {
                throw new Error("Invalid vector length.");
            }

            return Array.from({ length }, () => readType(type.vec));
        }

        if (type?.array) {
            const [itemType, length] = type.array;

            if (
                !Number.isSafeInteger(length) ||
                length < 0 ||
                length > data.length - offset
            ) {
                throw new Error("Invalid array length.");
            }

            return Array.from(
                { length },
                () => readType(itemType)
            );
        }

        throw new Error(
            `Unsupported IDL type: ${JSON.stringify(type)}`
        );
    }

    const args = instruction.args.map(arg => ({
        name: arg.name,
        type: arg.type,
        value: readType(arg.type)
    }));

    if (offset !== data.length) {
        throw new Error("Unexpected trailing instruction data.");
    }

    return {
        name: instruction.name,
        args,
        accounts: instruction.accounts
    };
}