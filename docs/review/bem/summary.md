# BEM bridge ownership contracts · 22 December 2026, Dhaka

**Controller identification confirmed at two sampled blocks.** The BSC adapter and X Layer token both returned `0xb3d85b42a045c1a88d800cad0f55d2566a4d3138` from owner(). On each chain, the runtime hashes for this address and its implementation matched the published Safe 1.4.1 artifacts. Both returned the same five owner addresses in the same order and a threshold of three.

| Read | Chain | Pinned block | Record |
|---|---|---:|---|
| [Adapter](https://bscscan.com/address/0xa84B8D3893De6e9922f2B29bE1e1b115845F5E72) | BSC 56 | [140700912](https://bscscan.com/block/140700912) | [56.json](56.json) |
| [Bridged token](https://web3.okx.com/explorer/xlayer/address/0x60e62efa9405d6873c5deabd4e6cc91c25363952/contract) | X Layer 196 | 79114079 | [196.json](196.json) |

## Evidence

Both [Safe proxy slot zero](https://docs.safe.global/reference-smart-account/deployment/SafeProxy) and masterCopy() returned the SafeL2 singleton `0x29fcB43b46531BcA003ddC8FCB67FFE91900C762`. The [pinned Safe deployment registry](https://github.com/safe-global/safe-deployments/blob/908626e65ba37ef518a37a9dcd73c8f3dc3624da/src/assets/v1.4.1/safe_l2.json) lists this address for both chains. Its runtime Keccak-256 matched both chain observations. The registry's canonical designation concerns the Safe deployment only.

The [published npm archive](https://registry.npmjs.org/@safe-global/safe-contracts/-/safe-contracts-1.4.1.tgz) matched its [registry integrity value](https://registry.npmjs.org/@safe-global%2fsafe-contracts/1.4.1). The decoded deployedBytecode fields for SafeProxy and SafeL2 matched the lengths and SHA-256 digests read on each chain. See [artifacts.json](artifacts.json) for archive paths, exact digests and source URLs. The archive was read without installing or running its code.

| Contract | Bytes | Runtime SHA-256 |
|---|---:|---|
| SafeProxy | 171 | a8a0fbd3cdf49e751346664e01b529a58322a814cf8df8d85deb20e63bd6415e |
| SafeL2 | 24,421 | c44b4d05d68c38405960653358247a004d6cf74c9ee508c250b7999f1aa8d524 |

## Limits

This establishes a match to published controller builds at those blocks using one public RPC per chain. It does not identify individuals, establish independent custody, confirm every action needs three approvals, or match the adapter and bridged token themselves to verified sources. The original BSC token is separate. BEM chain selection, bridge authority review and owner approval remain outstanding. No wallet actions, submissions or production changes occurred.
