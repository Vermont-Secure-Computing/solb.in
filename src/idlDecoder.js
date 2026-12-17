import { PublicKey } from "@solana/web3.js";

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