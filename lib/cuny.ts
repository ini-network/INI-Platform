// True for CUNY addresses: anything@cuny.edu or anything@<campus>.cuny.edu
// Anchored at the end so look-alikes such as @notcuny.edu don't pass.
export function isCunyEmail(email: string | null | undefined) {
    return !!email && /@([a-z0-9-]+\.)*cuny\.edu$/i.test(email);
}