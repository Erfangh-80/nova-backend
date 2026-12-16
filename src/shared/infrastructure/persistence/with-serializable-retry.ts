const MAX_RETRIES = 5;

function isWriteConflict(error: unknown): boolean {
    return (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034"
    );
}

export async function withSerializableRetry<T>(
    operation: () => Promise<T>,
): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
        try {
            return await operation();
        } catch (error) {
            if (!isWriteConflict(error) || attempt >= MAX_RETRIES) {
                throw error;
            }

            const delay = 10 * 2 ** attempt;

            await new Promise<void>((resolve) => {
                setTimeout(resolve, delay);
            });
        }
    }
}