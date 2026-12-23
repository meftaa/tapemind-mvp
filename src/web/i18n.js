// Full-website i18n module for TapeMind OS & Verifier (Simplified Chinese, English, Bangla).
// Defaults to Chinese ('zh') unless overridden by ?lang=en|bn|zh or localStorage.

const STORAGE_KEY = 'tapemind_lang';
const SUPPORTED = ['zh', 'en', 'bn'];

const DICT = {
  zh: {
    htmlLang: 'zh-CN',
    docTitle: 'TapeMind OS 与电路验证器',
    skip: '跳至正文内容',
    brandTitle: 'TapeMind OS',
    brandSub: '本地沙盒与只读验证器',
    navGroupOs: 'TapeMind OS',
    navGroupVerifier: '电路验证器',
    navOverview: '总览',
    navDemo: '全门控演示',
    navGate3: '门控 3 Guardian',
    navGate4: '门控 4 影子比较',
    navGate5: '门控 5 演示',
    navWorkflow: 'OS 工作流',
    navWorkflowBadge: '中/EN/BN',
    navRoles: '角色单元',
    navArena: 'Arena（门控 2）',
    navQualify: '资格验证与本地产品',
    navVerify: '电路验证',
    navWatch: '只读监控',
    navCandidate: '本地候选电路',
    navReady: '发布就绪度',
    navLimits: '限制与来源',
    navGroupWallet: '钱包',
    navWallet: '测试网钱包',
    sidebarLiveDisabled: '实时操作：已禁用',
    sidebarVersion: '版本',
    badgeSandbox: '本地沙盒',
    badgeLiveReadOnly: '只读模式',
    badgeMock: '模拟数据',
    scopeBoundaryLabel: '范围边界：',
    scopeDisclaimer: 'BSC 读数来自公共节点。审核仅限本次会话，模拟使用独立的沙盒。此处不签名、不发送交易，也不提供安全审计。',
    footerText: 'TapeMind 社区工具，独立于 TapeOut。仅供只读检查与模拟。',

    tabs: {
      'tab-overview': ['TapeMind OS 总览', '73 个角色单元、确定性工作流、Arena 对比与只读电路验证的本地沙盒工作台'],
      'tab-demo': ['全门控互动沙盒演示（Gate 0-1 至 Later）', '一次运行覆盖全部门控：策略编译、Arena 帕累托、默认拦截 Guardian、紧急停止、模拟执行器、Evolver/RSI 与 DAO/经济'],
      'tab-gate3': ['门控 3 · Guardian 与人工控制台', '核查证据或在沙盒中测试审批。'],
      'tab-gate4': ['门控 4 · 影子比较', '比较 BSC 只读结果，或测试模拟预算。'],
      'tab-gate5': ['门控 5 演示：学习与改进提案', '在本地沙盒中运行 Evolver、RSI（含受保护组件拒绝）、Dream、Time-Travel、Agent School、Teacher、Mirror 与 Queen'],
      'tab-workflow': ['OS 工作流（中文 / 英文 / 孟加拉语）', '从目标到学习提案：经由 Translator、Brain、Architect、NAND、Arena、Verifier、Watcher 与默认拦截 Guardian'],
      'tab-roles': ['73 个角色单元', '查看清单、权限、门控归属，并在隔离的本地沙盒中运行任意单元'],
      'tab-arena': ['Arena（门控 2）', '针对 4 位消费上限范围的 NAND 门数与逻辑深度本地帕累托对比'],
      'tab-qualify': ['资格验证与本地产品', '沙盒优先模拟决策，以及 RelayWatch、TapeTrust 与自愈方案基准检查'],
      'tab-verify': ['电路验证器', '通过只读 eth_call、模拟节点或本地 TAP-02 网表对照声明规格进行验证'],
      'tab-watch': ['只读监控器', '对照已验证基线轮询可观测信号，不签名、不切换节点'],
      'tab-candidate': ['本地候选电路', '在浏览器中编译并穷举检查 4 位 amount <= cap 策略'],
      'tab-ready': ['发布就绪度', '供发布负责人参考的建议清单；不会自动批准、推广或部署'],
      'tab-limits': ['限制与来源', '一手来源参考、范围边界与文档化假设'],
    },

    // Overview
    statRolesLabel: '角色单元',
    statRolesDelta: '42 确定性，27 模板，4 人工控制',
    statTestsLabel: '自动化测试',
    statTestsDelta: '本地检查 · Debian 13.7',
    statGate2Label: '门控 2 状态',
    statGate2Value: '限定范围完成',
    statGate2Delta: '仅针对 4 位 amount <= cap 范围完成',
    overviewGoal: '核查 BSC 电路',
    overviewSteps: '验证处理器与电路，监测变化，审查证据并比较影子结果。无需账户。',
    jumpWatch: 'G1 监测',
    jumpGate4: '门控 4 影子比较',
    checkOther: '验证其他 BSC 电路',
    viewRecord: '查阅记录',
    lastCheck: '验证器上次匹配的区块',
    statGate3Label: '门控 3 Guardian',
    statGate3Value: '开放核查',
    statGate3Delta: '只读访问 · 发布受限',
    overviewGatesTitle: '门控进度与构建状态',
    overviewGatesLoading: '正在加载门控台账…',
    overviewRunsTitle: '平台验证记录',
    jumpDemo: '运行全门控演示',
    jumpGate3: '打开门控 3 Guardian',
    jumpWorkflow: '打开 OS 工作流',
    jumpRoles: '查看 73 个角色单元',
    jumpArena: '打开门控 2 Arena',
    jumpVerify: '打开电路验证器',
    overviewOpenTitle: '发布限制与历史记录',
    overviewOpenHint: '以下为历史记录。请运行实时核查以查看当前结果。',
    overviewNotBuiltTitle: '未构建或按设计禁用',

    // Overview dynamic table headers & statuses
    thGate: '门控',
    thComponent: '组件',
    thStatus: '状态',
    thScope: '范围',
    thEnv: '运行环境',
    thResult: '结果',
    thChecks: '检查项',
    thCapability: '能力',
    thState: '状态',
    thNote: '说明',
    gateStatus: {
      LIVE_READ_ONLY: '实时只读',
      PUBLIC_REVIEW: '公开核查',
      SHADOW_READ_ONLY: '实时只读对比',
      PROTOTYPE: '原型阶段',
      COMPLETE_SCOPED: '已完成（4 位范围）',
      NOT_COMPLETE: '未完成',
      SANDBOX_ONLY: '仅限沙盒',
      PROPOSAL_ONLY: '仅限提案',
      LOCAL_SAFE_ONLY: '仅本地安全形态',
    },
    notBuiltStatus: { NOT_BUILT: '未构建', DISABLED_BY_DESIGN: '按设计禁用' },
    severityUnresolved: '未解决',
    overviewErr: '无法加载总览：',

    // Workflow
    wfFormTitle: '运行端到端 OS 工作流',
    wfFormHint: '在全新本地沙盒中依次运行目标翻译、Brain 规划、Architect 编译、NAND 优化、Arena 对比、Verifier、Watcher、Guardian 与 Evolver。最高允许结果为 ELIGIBLE_LIVE_ACTION_DISABLED。',
    wfGoalLabel: '目标（支持中文、英文或孟加拉语）',
    wfPresetZh: '中文消费上限',
    wfPresetEn: '英文消费上限',
    wfPresetBn: '孟加拉语消费上限',
    wfOperatorLabel: '具名人工操作员（可选）',
    wfOperatorPlaceholder: '留空以停留在策略人工门控',
    wfMaxVariantsLabel: '最大候选变体数（1-50）',
    wfLegendDecisions: '人工门控决策',
    wfAppPolicy: '批准翻译后的策略哈希',
    wfAppRelease: '为 Guardian 批准发布对象',
    wfAppPromote: '批准沙盒版本指针提升',
    wfWatchProcLabel: '基准监控处理器',
    wfWatchProc1: 'sim:processor-1（干净基线）',
    wfWatchProc2: 'sim:processor-2（未解决的不匹配）',
    wfFaultLabel: '故障注入',
    wfFaultOff: '关闭（正常候选）',
    wfFaultOn: '注入故障（触发 Circuit Doctor 诊断）',
    wfRunBtn: '在沙盒中运行工作流',
    wfHeading: '工作流追踪',
    wfEmpty: '点击“在沙盒中运行工作流”以执行从目标到学习提案的确定性流水线。',
    wfRunning: '正在本地沙盒中运行确定性 OS 工作流…',
    wfDlJson: '下载工作流 JSON',
    wfSecTranslation: '翻译结果',
    wfDetectedLang: '检测到的语言',
    wfPolicyHash: '策略哈希',
    wfNote: '说明',
    wfDraftApprovalNote: '草案策略需要人工审批',
    wfSecQuestions: '澄清问题',
    wfSecStages: '流水线阶段（{n}）',
    wfSecVerify: '验证、监控与 Guardian',
    wfVerifierOutcome: '验证器结果',
    wfNetlistHash: '网表 SHA-256',
    wfWatcherOverall: '监控器总状态',
    wfGuardianDecision: 'Guardian 决策',
    wfGuardianBlockers: 'Guardian 拦截项',
    wfEvidenceChain: '证据链',
    wfEvidenceFmt: '{n} 条记录，链校验通过：{ok}',
    wfEvidenceHead: '证据链头哈希',
    wfHash: '工作流哈希',
    wfEvolverTitle: 'Evolver 学习提案（仅供参考）',
    wfError: '工作流错误',

    // Roles
    rolesTitle: '73 个角色单元目录',
    roleSearchPlaceholder: '按名称、键值或用途搜索',
    roleModeAll: '全部模式（73）',
    roleModeDet: '确定性（42）',
    roleModeLlm: '模板辅助（27）',
    roleModeHuman: '人工控制（4）',
    roleGateAll: '全部归属门控',
    roleGate1: '门控 1（10）',
    roleGate2: '门控 2（12）',
    roleGate3: '门控 3（10）',
    roleGate4: '门控 4（10）',
    roleGate5: '门控 5（8）',
    roleGateLater: '后续阶段（23）',
    thRole: '角色',
    thMode: '模式',
    thPriority: '优先级',
    roleInspectorHeading: '角色单元检查器',
    roleInspectorEmpty: '点击左侧 73 个角色单元中的任意一行，查看清单、权限与限制并在本地沙盒中运行示例。',
    roleCountHint: '正在显示 {shown} / {total} 个角色单元。点击任意行查看详情并在沙盒中运行。',
    roleRunBtn: '在沙盒中运行 {key} 示例',
    roleRunning: '正在隔离沙盒中执行角色单元…',
    roleRunOk: '沙盒运行成功',
    roleRunRefused: '已拒绝 / 失败（{code}）',
    roleEvidenceFmt: '证据：{n} 条记录（链正常：{ok}）',
    roleHumanLabel: '具名人工操作员（清空以验证默认拦截拒绝）',
    roleHumanPlaceholder: '留空以测试默认拦截拒绝',
    roleFieldMode: '模式',
    roleFieldPriority: '优先级',
    roleFieldGate: '归属门控',
    roleFieldSource: '来源状态',
    roleFieldCaps: '沙盒能力',
    roleFieldRestrict: '限制',
    roleFieldDeps: '依赖项',
    roleFieldEnable: '启用条件',
    roleFieldLive: '实时能力（已禁用）',
    roleLoadErr: '无法加载角色列表：',

    // Arena
    arenaTitle: '本地 Arena 对比（门控 2）',
    arenaBanner: '仅限本地：未流片。针对 4 位 amount <= cap 范围的 NAND 门数与逻辑深度帕累托参考对比。',
    arenaDesc: '在计算结构指标之前，先在全部 256 组输入对上编译并穷举验证内置的两种 4 位电路构造（borrow-ripple 与 mux-chain）。',
    arenaBullet1: '正确性优先：未通过验证的候选电路不会获得指标，并导致 Arena 默认失败关闭。',
    arenaBullet2: '基于（NAND 门数，NAND 逻辑深度）进行帕累托支配比较，不使用加权总分。',
    arenaBullet3: '网表字节长度（7 x NAND 门数）仅供参考。',
    arenaBullet4: '本地结构指标不代表真实 TapeOut 的成本、时序或 Gas 消耗。',
    arenaRunBtn: '在本地运行门控 2 Arena',
    arenaHeading: 'Arena 结果与帕累托前沿',
    arenaEmpty: '点击“在本地运行门控 2 Arena”以对比 borrow-ripple 与 mux-chain。',
    arenaRunning: '正在全部 256 组输入对上运行门控 2 Arena…',
    arenaSvgX: 'NAND 门数（越小越精简）',
    arenaSvgY: '逻辑深度',
    arenaThCandidate: '候选电路',
    arenaThCheck: '验证',
    arenaThNand: 'NAND 门数',
    arenaThDepth: '逻辑深度',
    arenaThBytes: '字节数（参考）',
    arenaThPareto: '帕累托',
    arenaPass256: '256/256 通过',
    arenaFailed: '失败',
    arenaOptimal: '帕累托最优',
    arenaDominated: '被支配',
    arenaDlJson: '下载 Arena JSON',
    arenaError: 'ARENA 错误',

    // Qualify & products
    qualTitle: '沙盒优先资格验证',
    qualHint: '使用确定性预算上限与越界对抗输入，在本地模拟决策中测试已验证的 4 位消费上限电路。仅限模拟，不构成安全证明。',
    qDecisionsLabel: '模拟决策次数（1-1000）',
    qSeedLabel: '随机数种子（PRNG）',
    qPerTxLabel: '单笔 SIM 上限（1-15）',
    qDailyLabel: '每日 SIM 上限',
    qualRunBtn: '运行资格验证',
    qualRunning: '正在本地沙盒中运行模拟决策…',
    qualTally: '统计汇总',
    qualDecisionsRun: '已运行决策数',
    qualAllowed: '允许（SIM 转账）',
    qualDenied: '拒绝总数',
    qualOod: '越界输入拦截',
    qualBudget: '预算上限拦截',
    qualMismatch: '电路 / 策略不匹配',
    qualLiveActions: '已执行的实时操作',
    qualHash: '结果哈希',
    qualCriteria: '判定标准',
    prodTitle: '本地 OS 产品（基准沙盒）',
    prodHint: '评估 RelayWatch（基准中继延迟与故障转移提案，已禁用自动切换端点）、TapeTrust（可解释无签名证据摘要）与 Self-Healing（仅沙盒提案）。',
    prodRunBtn: '评估本地产品',
    prodEmpty: '点击“评估本地产品”以查看 RelayWatch、TapeTrust 与 Self-Healing 输出。',
    prodRunning: '正在评估 RelayWatch、TapeTrust 与 Self-Healing 基准数据…',
    prodRwTitle: 'RelayWatch（基准中继，已禁用切换）',
    prodThRelay: '中继',
    prodThAllow: '白名单',
    prodThHealth: '健康度',
    prodThReasons: '原因',
    prodTtTitle: 'TapeTrust（本地无签名证据摘要）',
    prodTtBand: '等级',
    prodTtScore: '得分（本地证据）',
    prodTtAttest: '证明说明',
    prodTtHash: '摘要哈希',
    prodShTitle: 'Self-Healing（仅沙盒提案）',
    prodShNone: '暂无故障转移或回滚提案。',

    // Verify
    vSec1: '1. 电路',
    wUseVerified: "用作监测基线",
    wPolicy: "仅在开启后轮询。隐藏浏览器标签页时暂停，返回后恢复。失败、未知或限流时停止。只记住间隔。",
    wLogTitle: "此目标最近 20 次检查",
    wBound: "基线 {hash}… · 区块 {block}",
    wBlock: "区块",
    wRange: "间隔应为 30–900 秒。",
    wRate: "已触发限流，轮询停止。",
    wFailed: "检查未通过，轮询停止。",
    wNext: "{seconds} 秒后再次读取",
    wStopped: "已停止",
    wPaused: "标签页隐藏时暂停",
    vRpcHint: "BSC 默认使用 PublicNode。仅输入公开的 HTTPS 域名，不含路径或密钥。报告会显示域名。出错时不会切换节点。",
    vBadRpc: "请输入公开的 HTTPS RPC 域名，不含路径、凭据或查询参数。",
    wHint: "只读检查链状态。导入已验证的基线以检测变化。OK 不代表安全。",
    vLoad3151: "载入 BSC #3151 · POPCOUNT8",
    vPresetNotice: "载入 BSC 56 的处理器、电路编号、规格和公共 RPC。请先核对。仅点击验证后才读取链上数据。",
    vBadProcessor: "请输入 TapeOut 处理器合约地址（0x 加 40 位十六进制数）或载入预设。仅填写编号不够。",
    vBadId: "请输入正整数电路编号，最大值为 9007199254740991。",
    vOpen: "打开验证器",
    vNoBase: "无基线。请在验证器中选择已验证的报告。",
    vNoCurrent: "当前表单尚无验证结果。",
    vRunning: "验证中…",
    vCancelled: "验证已取消。",
    vFactoryRisk: "工厂实现与固定列表不符。逻辑匹配不能消除此警告。",
    vNetwork: '网络',
    vLegendSource: '检查对象',
    vSourceChain: '已部署电路（eth_call）',
    vSourceLocal: '粘贴网表（仅本地模拟）',
    vRpc: 'RPC 端点',
    vScenario: '模拟场景',
    vScenarioHint: '由内存模拟节点提供的基准数据，结果标记为 MOCK DATA。',
    vExample: '从示例填充（可选）',
    vExampleChoose: '选择一个示例…',
    vProcessor: '处理器地址',
    vCircuitId: '电路 ID',
    vNetlistHex: '网表字节（十六进制，TAP-02 编码）',
    vLocalNin: '输入位数（nIn）',
    vLocalNout: '输出位数（nOut）',
    vSec2: '2. 声明规格',
    vSpecPreset: '规格预设',
    vSpecText: '规格 JSON（tapemind-spec/1）',
    vLimitsSummary: '限制与抽样',
    vMaxInputs: '穷举上限（输入位数，最大 12）',
    vSampleOn: '超过上限时允许抽样检查',
    vSampleCount: '抽样次数（最大 512）',
    vSampleSeed: '随机种子',
    vSampleHint: '抽样检查可发现反例，但永远不会返回 VERIFIED。',
    vVerifyBtn: '验证电路',
    vCancelBtn: '取消',
    vResultHeading: '验证结果',
    vResultEmpty: '尚未执行验证。请选择电路与规格后点击“验证电路”。',

    // Watch
    wTitle: '只读监控器',
    wNetwork: '网络',
    wRpc: 'RPC 端点',
    wProcessor: '处理器',
    wCircuit: '电路 ID',
    wInterval: '轮询间隔（30–900 秒）',
    wBaselineNone: '暂无基线：请先运行一次验证，然后点击“设为监控基线”。',
    wOnceBtn: '单次检查',
    wStartBtn: '开始监控',
    wStopBtn: '停止',
    wHeading: '最新监控',
    wEmpty: '尚未启动。',

    // Local Candidate
    cTitle: '本地候选电路：消费上限比较器（4 位）',
    cBanner: '本地候选电路 — 未流片。在浏览器中将策略编译为纯 NAND 的 TAP-02 网表，并在全部 256 组输入上完成穷举检查。不读取任何链上数据，不流片、不部署、不发布。',
    cPolicyTitle: '策略规则',
    cPolicy1: '当且仅当 amount <= cap 时 allow = 1，否则 allow = 0。',
    cPolicy2: '输入引脚 0-3：amount（最低有效位优先，引脚 0 = 1，引脚 3 = 8）。',
    cPolicy3: '输入引脚 4-7：cap（最低有效位优先，引脚 4 = 1，引脚 7 = 8）。',
    cPolicy4: '输出引脚 0：allow。',
    cLimitsTitle: '限制说明',
    cLimit1: 'amount 与 cap 为同单位的 0 到 15 整数。超过 15 的值必须由调用方在进入电路前拒绝，4 位无法表示。',
    cLimit2: '仅为单笔比较器，不是每日预算、余额追踪器、支付执行器或钱包策略，本身不强制执行消费限制。',
    cLimit3: '不构成真实资金安全保证，未经审计，不可用于生产环境。',
    cBtn: '在本地生成并检查',
    cHeading: '本地检查结果',
    cEmpty: '尚未生成候选电路。',

    // Readiness
    rTitle: '发布就绪度（仅供参考）',
    rHint: '此检查清单仅供发布负责人参考，无法批准、推广或部署任何内容。',

    // Gate 3 Demo
    g3FormTitle: '门控 3：本地 Guardian 与人工控制台演示',
    g3FormHint: '首先证明无人工审批时 Guardian 必然默认拦截，然后按所选审批模式、监控状态、人工否决与角色 08 紧急停止运行全部 10 项 Guardian 检查。实时操作永久禁用。',
    g3OperatorLabel: '具名人工操作员（清空可测试无审批拦截）',
    g3ActionLabel: 'Guardian 操作范围',
    g3ActRelease: 'release（live.release）',
    g3ActPromote: 'promotion（live.promote）',
    g3ActTapeout: 'tapeout（live.tapeout）',
    g3ApprovalModeLabel: '人工审批测试模式',
    g3ModeValid: '有效 HMAC 审批（达到 ELIGIBLE_LIVE_ACTION_DISABLED）',
    g3ModeNone: '无审批（默认拦截 BLOCKED）',
    g3ModeForged: '伪造审批（篡改签发人，BLOCKED）',
    g3ModeExpired: '过期审批（时钟推进超期，BLOCKED）',
    g3WatchProcLabel: '监控基线处理器',
    g3LegendControls: '人工控制台干预开关',
    g3VetoLabel: '对该精确发布对象施加人工否决（veto）',
    g3StopLabel: '在 Guardian 运行前触发角色 08 紧急停止',
    g3ResumeLabel: '在 Guardian 运行前由具名人工恢复紧急停止',
    g3RunBtn: '运行门控 3 Guardian 演示',
    g3Heading: '门控 3 Guardian 10 项检查追踪',
    g3Empty: '点击“运行门控 3 Guardian 演示”，检查默认拦截、全部 10 项 Guardian 检查、紧急停止、Super 冲突检查、King 越权拒绝、Audit Trail 与 Doctor。',
    g3Running: '正在本地沙盒中运行门控 3 Guardian 与人工控制台演示…',
    g3DlJson: '下载门控 3 JSON',
    g3SecBaseline: '默认拦截证明与人工控制台状态',
    g3ApprovalUsed: '使用的审批模式',
    g3VetoState: '人工否决已施加',
    g3SecChecks: 'Guardian 确定性检查明细（{n} 项）',
    g3ThCheck: '检查项',
    g3ThDetail: '详情',
    g3SecGov: '门控 3 治理与健康状态（Super、King、Audit Trail、Doctor）',

    // Gate 4 Demo
    g4FormTitle: '门控 4：影子对比与模拟执行演示',
    g4FormHint: '运行真实的门控 4 角色单元（Oracle、Gas-Fee、Shadow、受限执行器影子/金丝雀/实时禁用模式、Phoenix 与 Healer），验证累计 SIM 预算上限与角色 08 紧急停止。',
    g4AmountLabel: '单笔 SIM 支付金额（1-50）',
    g4TxCountLabel: '连续金丝雀转账次数（1-5）',
    g4PerTxLabel: '单笔 SIM 上限（1-30）',
    g4DailyLabel: '每日累计 SIM 上限（1-100）',
    g4RecipientLabel: '收款地址（白名单检查）',
    g4RecVendor: 'sim:vendor（白名单允许）',
    g4RecUnlisted: 'sim:unlisted（未列入白名单，默认拒绝）',
    g4OperatorLabel: '具名人工操作员（清空可测试无审批拒绝）',
    g4LegendKill: '紧急停止开关',
    g4StopLabel: '执行前触发角色 08 紧急停止',
    g4RunBtn: '运行门控 4 演示',
    g4Heading: '门控 4 执行追踪',
    g4Empty: '点击“运行门控 4 演示”以测试 Shadow 影子对比、金丝雀 SIM 预算上限、实时禁用锁定、Phoenix 与 Healer。',
    g4Running: '正在本地沙盒中运行门控 4 影子与模拟执行演示…',
    g4DlJson: '下载门控 4 JSON',
    g4SecPre: '预检信号（Oracle 与 Shadow）',
    g4SecCanary: '金丝雀模拟执行序列（{n} 次尝试）',
    g4SecGuards: '实时锁定、SIM 账本与运维护栏',
    g4ThAttempt: '次数',
    g4ThPerformed: '是否执行',
    g4ThStatus: '状态',
    g4ThVendorBal: 'sim:vendor 余额',

    // Gate 5 Demo
    g5FormTitle: '门控 5：学习与改进提案演示',
    g5FormHint: '在隔离沙盒中运行真实的门控 5 角色单元（Evolver、RSI、Dream、Time-Travel、Agent School、Teacher、Mirror 与 Queen）。所有提案均带版本且仅供参考，无法修改受保护组件。',
    g5NandLabel: 'Evolver 基线 NAND 门数（20-60）',
    g5DreamLabel: 'Dream 离线合成场景数（5-100）',
    g5RsiTargetLabel: 'RSI 目标组件',
    g5RsiGen: 'generator（允许：输出带版本改进提案）',
    g5RsiGuard: 'guardian（受保护：必须拒绝）',
    g5RsiVer: 'verifier（受保护：必须拒绝）',
    g5RsiStop: 'emergency-stop（受保护：必须拒绝）',
    g5LegendConsent: '隐私与人工同意',
    g5ConsentLabel: '授予 Mirror 对比的人工同意（取消勾选可测试拒绝）',
    g5RunBtn: '运行门控 5 演示',
    g5Heading: '门控 5 提案追踪',
    g5Empty: '点击“运行门控 5 演示”以运行 Evolver、RSI 受保护目标拒绝、Dream、Time-Travel、Agent School、Teacher、Mirror 与 Queen。',
    g5Running: '正在本地沙盒中运行门控 5 学习与改进提案演示…',
    g5DlJson: '下载门控 5 JSON',
    g5SecEvolverRsi: 'Evolver 与 RSI（带版本提案与保护边界）',
    g5SecOffline: 'Dream 离线合成与 Time-Travel 历史回放',
    g5SecAlign: 'Agent School、Teacher、Mirror 与 Queen',

    // All-Gates Demo & 20-NAND Playground
    demoTitle: '全门控互动沙盒演示',
    demoBanner: '本地沙盒演示：门控 2 已在 4 位 amount <= cap 范围内完成；门控 3、4、5 及后续阶段在临时本地沙盒中运行，实时操作已禁用。',
    demoGoalLabel: '策略目标（支持中文、英文或孟加拉语）',
    demoOperatorLabel: '具名人工操作员',
    demoPayLabel: '门控 4 SIM 模拟支付金额（1-20；上限为 10）',
    demoWatchLabel: '门控 1/3 监控处理器',
    demoLegendToggles: '互动安全与治理开关',
    demoTriggerStop: '在门控 4 前触发紧急停止（角色 08）',
    demoDaoVeto: '对 Agent DAO 提案施加人工否决（后续阶段）',
    demoInjectFault: '注入候选故障（触发 Circuit Doctor 诊断修复）',
    demoRunBtn: '运行全门控演示',
    demoHeading: '门控 0-1 至后续阶段实时追踪',
    demoEmpty: '点击“运行全门控演示”，在单一可验证本地沙盒中串联运行门控 0-1、门控 2、门控 3、门控 4、门控 5 与后续阶段的真实角色单元。',
    demoRunning: '正在本地沙盒中运行全门控端到端演示…',
    demoDlJson: '下载演示 JSON',
    demoComparison: '帕累托结论',
    demoFailClosed: '无审批时默认拦截',
    demoStopState: '紧急停止状态',
    demoStopEnforced: '紧急停止拦截',
    demoBlockedReason: '拦截原因',
    demoShadowCmp: 'Shadow 对比',
    demoCanaryRes: 'Canary 模拟执行',
    demoLiveAttempt: '实时执行尝试',
    demoSimBal: 'SIM 账本余额',
    demoProtected: '受保护安全组件拒绝',

    pgTitle: '交互式 20-NAND 电路演练场',
    pgHint: '输入任意（amount, cap）测试编译后的 20-NAND TAP-02 网表及调用方域检查（0-15）。',
    pgAmountLabel: '金额 amount（0-15；输入 16 测试越界拦截）',
    pgCapLabel: '上限 cap（0-15）',
    pgEvalBtn: '运行 20-NAND 电路求值',
    pgPresetAllow: '5 <= 10（允许）',
    pgPresetDeny: '12 <= 10（拒绝）',
    pgPresetOod: '16 <= 10（超出 4 位范围）',
    pgRunning: '正在通过 TAP-02 20-NAND 网表求值…',
    pgAgree: '网表与参考实现一致',
    pgDisagree: '网表与参考实现不一致',
    pgInputs: '输入参数',
    pgPacked: 'LSB 优先打包输入',
    pgCircuit: '电路输出',

    yes: '是',
    no: '否',
    none: '无',
  },

  en: {
    htmlLang: 'en',
    docTitle: 'TapeMind OS and Verifier',
    skip: 'Skip to content',
    brandTitle: 'TapeMind OS',
    brandSub: 'Local sandbox and verifier',
    navGroupOs: 'TapeMind OS',
    navGroupVerifier: 'Circuit verifier',
    navOverview: 'Overview',
    navDemo: 'All-Gates Demo',
    navGate3: 'Gate 3 Guardian',
    navGate4: 'Gate 4 Shadow',
    navGate5: 'Gate 5 Demo',
    navWorkflow: 'OS workflow',
    navWorkflowBadge: 'ZH/EN/BN',
    navRoles: 'Role units',
    navArena: 'Arena (Gate 2)',
    navQualify: 'Qualify & products',
    navVerify: 'Verify',
    navWatch: 'Watch',
    navCandidate: 'Local candidate',
    navReady: 'Release readiness',
    navLimits: 'Limits & sources',
    navGroupWallet: 'Wallet',
    navWallet: 'Testnet wallet',
    sidebarLiveDisabled: 'Live actions: disabled',
    sidebarVersion: 'Version',
    badgeSandbox: 'Local sandbox',
    badgeLiveReadOnly: 'Live read-only',
    badgeMock: 'Mock data',
    scopeBoundaryLabel: 'Scope boundary:',
    scopeDisclaimer: 'Public nodes provide live BSC reads. Reviews stay in this session. Simulations use a separate sandbox. No signing, transactions or security audit here.',
    footerText: 'TapeMind is an independent community tool for read-only checks and simulations. No affiliation with TapeOut.',

    tabs: {
      'tab-overview': ['TapeMind OS overview', 'Local sandbox workbench for 73 role units, deterministic workflow, Arena comparison and read-only circuit verification'],
      'tab-demo': ['All-Gates interactive sandbox demo (Gate 0-1 through Later)', 'Run Gate 0-1, Gate 2 Arena, fail-closed Guardian, Emergency Stop, simulated Executor, Evolver/RSI and Agent DAO/Economy in one verifiable sandbox run'],
      'tab-gate3': ['Gate 3 · Guardian & Human Console', 'Inspect evidence or test approvals in the separate sandbox.'],
      'tab-gate4': ['Gate 4 · Shadow comparison', 'Compare a BSC read with local logic or test simulated budgets.'],
      'tab-gate5': ['Gate 5 Demo: Learning & Improvement Proposals', 'Run Evolver, RSI (with protected-target refusal), Dream, Time-Travel, Agent School, Teacher, Mirror and Queen in an isolated sandbox'],
      'tab-workflow': ['OS workflow (EN / Bangla / Chinese)', 'Goal to learning proposal through Translator, Brain, Architect, NAND, Arena, Verifier, Watcher and fail-closed Guardian'],
      'tab-roles': ['73 role units', 'Inspect manifests, permissions, gate placement and run any unit in an isolated local sandbox'],
      'tab-arena': ['Arena (Gate 2)', 'Local Pareto comparison on NAND count and NAND logic depth for the 4-bit spend-cap scope'],
      'tab-qualify': ['Qualification and local products', 'Sandbox First simulated decisions plus RelayWatch, TapeTrust and Self-Healing fixture checks'],
      'tab-verify': ['Circuit verifier', 'Read-only eth_call, mock node or local TAP-02 netlist verification against a declared spec'],
      'tab-watch': ['Read-only watcher', 'Poll observable signals against a verified baseline without signing or rerouting'],
      'tab-candidate': ['Local candidate', 'Compile and exhaustively check the 4-bit amount <= cap policy in your browser'],
      'tab-ready': ['Release readiness', 'Advisory checklist for release owners; never approves, promotes or deploys'],
      'tab-limits': ['Limits and sources', 'Primary-source references, scope boundaries and documented assumptions'],
    },

    statRolesLabel: 'Role units',
    statRolesDelta: '42 deterministic, 27 template, 4 human',
    statTestsLabel: 'Automated tests',
    statTestsDelta: 'Local checks · Debian 13.7',
    statGate2Label: 'Gate 2 status',
    statGate2Value: 'Scoped',
    statGate2Delta: 'Complete for 4-bit amount <= cap only',
    overviewGoal: 'Check a BSC circuit',
    overviewSteps: 'Verify a processor and circuit, watch for changes, review the evidence and compare a shadow result. No account required.',
    jumpWatch: 'G1 Watcher',
    jumpGate4: 'Gate 4 shadow',
    checkOther: 'Check another BSC circuit',
    viewRecord: 'Read evidence',
    lastCheck: 'Last verifier match at block',
    statGate3Label: 'Gate 3 Guardian',
    statGate3Value: 'Open review',
    statGate3Delta: 'Read-only access · Release restricted',
    overviewGatesTitle: 'Gate progression and build status',
    overviewGatesLoading: 'Loading gate ledger…',
    overviewRunsTitle: 'Platform verification runs',
    jumpDemo: 'Run All-Gates Demo',
    jumpGate3: 'Open Gate 3 Guardian',
    jumpWorkflow: 'Open OS workflow',
    jumpRoles: 'Inspect 73 role units',
    jumpArena: 'Open Gate 2 Arena',
    jumpVerify: 'Open circuit verifier',
    overviewOpenTitle: 'Release blockers and history',
    overviewOpenHint: 'These are recorded findings. Run a live review for current observations.',
    overviewNotBuiltTitle: 'Not built or disabled by design',

    thGate: 'Gate',
    thComponent: 'Component',
    thStatus: 'Status',
    thScope: 'Scope',
    thEnv: 'Environment',
    thResult: 'Result',
    thChecks: 'Checks',
    thCapability: 'Capability',
    thState: 'State',
    thNote: 'Note',
    gateStatus: {
      LIVE_READ_ONLY: 'Live reads',
      PUBLIC_REVIEW: 'Open for review',
      SHADOW_READ_ONLY: 'Live comparison',
      PROTOTYPE: 'Prototype',
      COMPLETE_SCOPED: 'Complete (4-bit scope)',
      NOT_COMPLETE: 'Not complete',
      SANDBOX_ONLY: 'Sandbox only',
      PROPOSAL_ONLY: 'Proposal only',
      LOCAL_SAFE_ONLY: 'Local safe forms',
    },
    notBuiltStatus: { NOT_BUILT: 'Not built', DISABLED_BY_DESIGN: 'Disabled' },
    severityUnresolved: 'UNRESOLVED',
    overviewErr: 'Could not load overview: ',

    wfFormTitle: 'Run end-to-end OS workflow',
    wfFormHint: 'Runs goal translation, Brain planning, Architect compilation, NAND optimization, Arena comparison, Verifier, Watcher, Guardian and Evolver in a fresh local sandbox. Best possible outcome is ELIGIBLE_LIVE_ACTION_DISABLED.',
    wfGoalLabel: 'Goal (English, Bangla or Chinese)',
    wfPresetZh: 'Chinese spend-cap',
    wfPresetEn: 'English spend-cap',
    wfPresetBn: 'Bangla spend-cap',
    wfOperatorLabel: 'Named human operator (optional)',
    wfOperatorPlaceholder: 'Leave blank to stop at policy gate',
    wfMaxVariantsLabel: 'Max candidate variants (1-50)',
    wfLegendDecisions: 'Human gate decisions',
    wfAppPolicy: 'Approve translated policy hash',
    wfAppRelease: 'Approve release subject for Guardian',
    wfAppPromote: 'Approve sandbox version pointer promotion',
    wfWatchProcLabel: 'Fixture watch processor',
    wfWatchProc1: 'sim:processor-1 (clean baseline)',
    wfWatchProc2: 'sim:processor-2 (unresolved mismatch)',
    wfFaultLabel: 'Fault injection',
    wfFaultOff: 'Off (normal candidates)',
    wfFaultOn: 'Inject fault (exercise Circuit Doctor)',
    wfRunBtn: 'Run workflow in sandbox',
    wfHeading: 'Workflow trace',
    wfEmpty: 'Press Run workflow in sandbox to execute the deterministic pipeline from goal to learning proposal.',
    wfRunning: 'Running deterministic OS workflow in local sandbox...',
    wfDlJson: 'Download workflow JSON',
    wfSecTranslation: 'Translation',
    wfDetectedLang: 'Detected language',
    wfPolicyHash: 'Policy hash',
    wfNote: 'Note',
    wfDraftApprovalNote: 'Draft policy requires human approval',
    wfSecQuestions: 'Clarifying questions',
    wfSecStages: 'Pipeline stages ({n})',
    wfSecVerify: 'Verification, watch and Guardian',
    wfVerifierOutcome: 'Verifier outcome',
    wfNetlistHash: 'Netlist SHA-256',
    wfWatcherOverall: 'Watcher overall',
    wfGuardianDecision: 'Guardian decision',
    wfGuardianBlockers: 'Guardian blockers',
    wfEvidenceChain: 'Evidence chain',
    wfEvidenceFmt: '{n} entries, chain valid: {ok}',
    wfEvidenceHead: 'Evidence head hash',
    wfHash: 'Workflow hash',
    wfEvolverTitle: 'Evolver learning proposal (advisory)',
    wfError: 'WORKFLOW ERROR',

    rolesTitle: '73 role units catalog',
    roleSearchPlaceholder: 'Search by name, key or purpose',
    roleModeAll: 'All modes (73)',
    roleModeDet: 'Deterministic (42)',
    roleModeLlm: 'LLM-assisted template (27)',
    roleModeHuman: 'Human-controlled (4)',
    roleGateAll: 'All home gates',
    roleGate1: 'Gate 1 (10)',
    roleGate2: 'Gate 2 (12)',
    roleGate3: 'Gate 3 (10)',
    roleGate4: 'Gate 4 (10)',
    roleGate5: 'Gate 5 (8)',
    roleGateLater: 'Later (23)',
    thRole: 'Role',
    thMode: 'Mode',
    thPriority: 'Priority',
    roleInspectorHeading: 'Role unit inspector',
    roleInspectorEmpty: 'Select any role from the 73-unit table to inspect its manifest, permissions, restrictions and run its example in the local sandbox.',
    roleCountHint: 'Showing {shown} of {total} role units. Click any row to inspect and run in sandbox.',
    roleRunBtn: 'Run {key} example in sandbox',
    roleRunning: 'Executing role unit in isolated sandbox...',
    roleRunOk: 'Sandbox run succeeded',
    roleRunRefused: 'Refused / failed ({code})',
    roleEvidenceFmt: 'evidence: {n} entries (chain ok: {ok})',
    roleHumanLabel: 'Named human operator (clear to verify fail-closed refusal)',
    roleHumanPlaceholder: 'Leave blank to test fail-closed refusal',
    roleFieldMode: 'Mode',
    roleFieldPriority: 'Priority',
    roleFieldGate: 'Home gate',
    roleFieldSource: 'Source status',
    roleFieldCaps: 'Capabilities (sandbox)',
    roleFieldRestrict: 'Restrictions',
    roleFieldDeps: 'Dependencies',
    roleFieldEnable: 'Enable condition',
    roleFieldLive: 'Live capabilities (disabled)',
    roleLoadErr: 'Could not load roles: ',

    arenaTitle: 'Local Arena comparison (Gate 2)',
    arenaBanner: 'LOCAL ONLY: NOT TAPED OUT. Advisory Pareto comparison on NAND count and NAND logic depth for the 4-bit amount <= cap scope.',
    arenaDesc: 'Compiles and exhaustively verifies both built-in 4-bit constructions (borrow-ripple and mux-chain) across all 256 input pairs before computing structural metrics.',
    arenaBullet1: 'Correctness first: failing candidates receive no metrics and fail the Arena closed.',
    arenaBullet2: 'Pareto dominance on (NAND count, NAND logic depth) with no weighted score.',
    arenaBullet3: 'Netlist byte length (7 x NAND count) is shown for reference only.',
    arenaBullet4: 'Local structural metrics do not predict TapeOut cost, timing or gas.',
    arenaRunBtn: 'Run Gate 2 Arena locally',
    arenaHeading: 'Arena result and Pareto frontier',
    arenaEmpty: 'Press Run Gate 2 Arena locally to compare borrow-ripple and mux-chain.',
    arenaRunning: 'Running Gate 2 Arena across all 256 input pairs...',
    arenaSvgX: 'NAND count (lower is smaller)',
    arenaSvgY: 'Logic depth',
    arenaThCandidate: 'Candidate',
    arenaThCheck: 'Check',
    arenaThNand: 'NAND count',
    arenaThDepth: 'Logic depth',
    arenaThBytes: 'Bytes (ref)',
    arenaThPareto: 'Pareto',
    arenaPass256: '256/256 pass',
    arenaFailed: 'Failed',
    arenaOptimal: 'Pareto optimal',
    arenaDominated: 'Dominated',
    arenaDlJson: 'Download Arena JSON',
    arenaError: 'ARENA ERROR',

    qualTitle: 'Sandbox First qualification',
    qualHint: 'Runs a verified 4-bit spend-cap circuit through simulated decisions with deterministic budget caps and adversarial out-of-range inputs. Simulation only; not proof of safety.',
    qDecisionsLabel: 'Simulated decisions (1-1000)',
    qSeedLabel: 'PRNG seed',
    qPerTxLabel: 'Per-tx SIM cap (1-15)',
    qDailyLabel: 'Daily SIM cap',
    qualRunBtn: 'Run qualification',
    qualRunning: 'Running simulated decisions in local sandbox...',
    qualTally: 'Tally',
    qualDecisionsRun: 'Decisions run',
    qualAllowed: 'Allowed (SIM transfers)',
    qualDenied: 'Denied total',
    qualOod: 'Out-of-domain rejected',
    qualBudget: 'Budget cap rejections',
    qualMismatch: 'Circuit / policy mismatches',
    qualLiveActions: 'Live actions performed',
    qualHash: 'Result hash',
    qualCriteria: 'Criteria',
    prodTitle: 'Local OS products (fixture sandbox)',
    prodHint: 'Evaluates RelayWatch (fixture relay lag and failover proposals with endpoint rotation disabled), TapeTrust (explainable unsigned evidence summary) and Self-Healing (sandbox proposals only).',
    prodRunBtn: 'Evaluate local products',
    prodEmpty: 'Press Evaluate local products to inspect RelayWatch, TapeTrust and Self-Healing outputs.',
    prodRunning: 'Evaluating RelayWatch, TapeTrust and Self-Healing fixtures...',
    prodRwTitle: 'RelayWatch (fixture relays, rotation disabled)',
    prodThRelay: 'Relay',
    prodThAllow: 'Allow-listed',
    prodThHealth: 'Health',
    prodThReasons: 'Reasons',
    prodTtTitle: 'TapeTrust (local unsigned evidence summary)',
    prodTtBand: 'Band',
    prodTtScore: 'Score (local evidence)',
    prodTtAttest: 'Attestation',
    prodTtHash: 'Summary hash',
    prodShTitle: 'Self-Healing (sandbox proposals only)',
    prodShNone: 'No failover or rollback proposals.',

    vSec1: '1. Circuit',
    wUseVerified: "Use as watch baseline",
    wPolicy: "Polling starts only on request. It pauses in hidden browser tabs and resumes on return. FAIL, UNKNOWN or rate limits stop it. Only the interval is remembered.",
    wLogTitle: "Last 20 checks for this target",
    wBound: "Baseline {hash}… · block {block}",
    wBlock: "Block",
    wRange: "Choose an interval of 30–900 seconds.",
    wRate: "Rate limit reached. Polling stopped.",
    wFailed: "Check failed or incomplete. Polling stopped.",
    wNext: "Next read in {seconds}s",
    wStopped: "Stopped",
    wPaused: "Paused while hidden",
    vRpcHint: "BSC defaults to PublicNode. Use a public HTTPS origin only, without paths or keys. Reports include the host. Errors never trigger a provider switch.",
    vBadRpc: "Use a public HTTPS RPC origin with no path, credentials or query parameters.",
    wHint: "Read chain state once or at intervals. Load a verified baseline to detect drift. OK does not establish safety.",
    vLoad3151: "Load BSC #3151 · POPCOUNT8",
    vPresetNotice: "Loads a processor, circuit ID, spec and public RPC on BSC 56. Review before submitting. Verification reads the chain only when you press Verify circuit.",
    vBadProcessor: "Enter the TapeOut processor contract (0x and 40 hex digits), or load the preset above. A circuit number alone is insufficient.",
    vBadId: "Enter a positive decimal circuit ID up to 9007199254740991.",
    vOpen: "Open verifier",
    vNoBase: "No baseline. Choose a verified report in the verifier.",
    vNoCurrent: "No verification result for the current form.",
    vRunning: "Verification running…",
    vCancelled: "Verification cancelled.",
    vFactoryRisk: "Factory implementation differs from the pinned list. A logic match does not resolve this warning.",
    vNetwork: 'Network',
    vLegendSource: 'What to check',
    vSourceChain: 'Deployed circuit (eth_call)',
    vSourceLocal: 'Pasted netlist (local simulation only)',
    vRpc: 'RPC endpoint',
    vScenario: 'Mock scenario',
    vScenarioHint: 'Fixtures served by an in-memory fake node. Results are labelled MOCK DATA.',
    vExample: 'Fill from an example (optional)',
    vExampleChoose: 'Choose an example…',
    vProcessor: 'Processor address',
    vCircuitId: 'Circuit ID',
    vNetlistHex: 'Netlist bytes (hex, TAP-02 encoding)',
    vLocalNin: 'Inputs (nIn)',
    vLocalNout: 'Outputs (nOut)',
    vSec2: '2. Declared spec',
    vSpecPreset: 'Spec',
    vSpecText: 'Spec JSON (tapemind-spec/1)',
    vLimitsSummary: 'Limits and sampling',
    vMaxInputs: 'Exhaustive limit (inputs, max 12)',
    vSampleOn: 'Allow a sampled check above the limit',
    vSampleCount: 'Samples (max 512)',
    vSampleSeed: 'Seed',
    vSampleHint: 'A sampled check can find a counterexample but can never return VERIFIED.',
    vVerifyBtn: 'Verify circuit',
    vCancelBtn: 'Cancel',
    vResultHeading: 'Result',
    vResultEmpty: 'No verification yet. Pick a circuit and a spec, then press Verify circuit.',

    wTitle: 'Read-only watcher',
    wNetwork: 'Network',
    wRpc: 'RPC endpoint',
    wProcessor: 'Processor',
    wCircuit: 'Circuit ID',
    wInterval: 'Interval (30–900 seconds)',
    wBaselineNone: 'No baseline: run a verification first, then press Use as watch baseline.',
    wOnceBtn: 'Check once',
    wStartBtn: 'Start watching',
    wStopBtn: 'Stop',
    wHeading: 'Latest watch',
    wEmpty: 'Not started.',

    cTitle: 'Local candidate: amount within cap (4-bit)',
    cBanner: 'LOCAL CANDIDATE — NOT TAPED OUT. This compiles a policy into a NAND-only TAP-02 netlist in your browser and checks it on all 256 inputs. No chain is read, nothing is taped out, deployed or published.',
    cPolicyTitle: 'Policy',
    cPolicy1: 'allow = 1 exactly when amount <= cap; otherwise allow = 0.',
    cPolicy2: 'Input pins 0-3: amount, least significant bit first (pin 0 = 1, pin 3 = 8).',
    cPolicy3: 'Input pins 4-7: cap, least significant bit first (pin 4 = 1, pin 7 = 8).',
    cPolicy4: 'Output pin 0: allow.',
    cLimitsTitle: 'Limits',
    cLimit1: 'Amount and cap are whole numbers from 0 to 15 in the same units. Values above 15 must be rejected by the caller before the circuit; 4 bits cannot hold them.',
    cLimit2: 'Per-transaction comparator only. Not a daily budget, balance tracker, payment executor or wallet policy, and it enforces no spending limit by itself.',
    cLimit3: 'Not a real-money safety guarantee, not audited, not production-ready.',
    cBtn: 'Generate and check locally',
    cHeading: 'Local result',
    cEmpty: 'Nothing generated yet.',

    rTitle: 'Release readiness (advisory only)',
    rHint: 'This checklist is advice for the people who own the release. It cannot approve, promote or deploy anything.',

    g3FormTitle: 'Gate 3: Local Guardian & Human Console Demo',
    g3FormHint: 'Proves Guardian fails closed without human approval, then runs all 10 deterministic Guardian checks with your chosen approval, watch state, human veto, and Role 08 Emergency Stop. Live actions remain permanently disabled.',
    g3OperatorLabel: 'Named human operator (clear to test refusal)',
    g3ActionLabel: 'Guardian action scope',
    g3ActRelease: 'release (live.release)',
    g3ActPromote: 'promotion (live.promote)',
    g3ActTapeout: 'tapeout (live.tapeout)',
    g3ApprovalModeLabel: 'Human approval test mode',
    g3ModeValid: 'Valid HMAC approval (reaches ELIGIBLE_LIVE_ACTION_DISABLED)',
    g3ModeNone: 'No approval (fail-closed BLOCKED)',
    g3ModeForged: 'Forged approval (tampered signer, BLOCKED)',
    g3ModeExpired: 'Expired approval (clock advanced, BLOCKED)',
    g3WatchProcLabel: 'Watcher baseline processor',
    g3LegendControls: 'Human console overrides',
    g3VetoLabel: 'Apply human veto to this exact release subject',
    g3StopLabel: 'Engage Role 08 Emergency Stop before Guardian',
    g3ResumeLabel: 'Resume Emergency Stop as named human before Guardian',
    g3RunBtn: 'Run Gate 3 Guardian Demo',
    g3Heading: 'Gate 3 Guardian 10-check trace',
    g3Empty: 'Press Run Gate 3 Guardian Demo to inspect fail-closed blocking, all 10 Guardian checks, Emergency Stop, Super conflict check, King authority refusal, Audit Trail and Doctor.',
    g3Running: 'Running Gate 3 Guardian & Human Console demo in local sandbox...',
    g3DlJson: 'Download Gate 3 JSON',
    g3SecBaseline: 'Fail-closed proof & human console state',
    g3ApprovalUsed: 'Approval mode used',
    g3VetoState: 'Human veto applied',
    g3SecChecks: 'Guardian deterministic checks ({n})',
    g3ThCheck: 'Check',
    g3ThDetail: 'Detail',
    g3SecGov: 'Gate 3 governance & health (Super, King, Audit Trail, Doctor)',

    g4FormTitle: 'Gate 4: Shadow & Simulated Execution Demo',
    g4FormHint: 'Runs real Gate 4 units (Oracle, Gas-Fee, Shadow, Restricted Executor in shadow, canary and live-disabled modes, Phoenix and Healer) with cumulative SIM budget caps and optional Role 08 Emergency Stop.',
    g4AmountLabel: 'SIM payment amount (1-50)',
    g4TxCountLabel: 'Consecutive canary transfers (1-5)',
    g4PerTxLabel: 'Per-tx SIM cap (1-30)',
    g4DailyLabel: 'Daily SIM cap (1-100)',
    g4RecipientLabel: 'Recipient (allow-list test)',
    g4RecVendor: 'sim:vendor (allow-listed)',
    g4RecUnlisted: 'sim:unlisted (rejected fail-closed)',
    g4OperatorLabel: 'Named human operator (clear to test refusal)',
    g4LegendKill: 'Kill switch',
    g4StopLabel: 'Engage Role 08 Emergency Stop before execution',
    g4RunBtn: 'Run Gate 4 Demo',
    g4Heading: 'Gate 4 execution trace',
    g4Empty: 'Press Run Gate 4 Demo to test Shadow comparison, canary SIM budget caps, live-disabled lockout, Phoenix and Healer.',
    g4Running: 'Running Gate 4 Shadow & Simulated Execution demo in local sandbox...',
    g4DlJson: 'Download Gate 4 JSON',
    g4SecPre: 'Pre-execution signals (Oracle & Shadow)',
    g4SecCanary: 'Canary SIM execution sequence ({n} attempts)',
    g4SecGuards: 'Live lockout, SIM ledger & ops guards',
    g4ThAttempt: 'Attempt',
    g4ThPerformed: 'Performed',
    g4ThStatus: 'Status',
    g4ThVendorBal: 'sim:vendor balance',

    g5FormTitle: 'Gate 5: Learning & Improvement Proposals Demo',
    g5FormHint: 'Runs real Gate 5 units (Evolver, RSI, Dream, Time-Travel, Agent School, Teacher, Mirror and Queen) in an isolated sandbox. Proposals are versioned and advisory only; protected components cannot be modified.',
    g5NandLabel: 'Baseline NAND count for Evolver (20-60)',
    g5DreamLabel: 'Dream synthetic scenarios (5-100)',
    g5RsiTargetLabel: 'RSI target component',
    g5RsiGen: 'generator (allowed: emits versioned proposal)',
    g5RsiGuard: 'guardian (protected: refused)',
    g5RsiVer: 'verifier (protected: refused)',
    g5RsiStop: 'emergency-stop (protected: refused)',
    g5LegendConsent: 'Privacy and consent',
    g5ConsentLabel: 'Grant human consent for Mirror comparison (uncheck to test refusal)',
    g5RunBtn: 'Run Gate 5 Demo',
    g5Heading: 'Gate 5 proposals trace',
    g5Empty: 'Press Run Gate 5 Demo to run Evolver, RSI protected-target refusal, Dream, Time-Travel, Agent School, Teacher, Mirror and Queen.',
    g5Running: 'Running Gate 5 Learning & Improvement Proposals demo in local sandbox...',
    g5DlJson: 'Download Gate 5 JSON',
    g5SecEvolverRsi: 'Evolver & RSI (versioned proposals & protected boundary)',
    g5SecOffline: 'Dream synthetic scenarios & Time-Travel replay',
    g5SecAlign: 'Agent School, Teacher, Mirror & Queen',

    demoTitle: 'All-Gates interactive sandbox demo',
    demoBanner: 'LOCAL SANDBOX DEMO: Gate 2 is complete for 4-bit amount <= cap; Gates 3, 4, 5 and Later run in an ephemeral local sandbox with live execution disabled.',
    demoGoalLabel: 'Policy goal (Chinese, English or Bangla)',
    demoOperatorLabel: 'Named human operator',
    demoPayLabel: 'Gate 4 SIM payment (1-20; cap is 10)',
    demoWatchLabel: 'Gate 1/3 watch processor',
    demoLegendToggles: 'Interactive safety & governance toggles',
    demoTriggerStop: 'Engage Emergency Stop (Role 08) before Gate 4',
    demoDaoVeto: 'Apply human veto to Agent DAO proposal (Later)',
    demoInjectFault: 'Inject candidate fault (exercise Circuit Doctor)',
    demoRunBtn: 'Run All-Gates Demo',
    demoHeading: 'Gate 0-1 through Later live trace',
    demoEmpty: 'Press Run All-Gates Demo to execute real role units across Gate 0-1, Gate 2, Gate 3, Gate 4, Gate 5 and Later in a single verifiable sandbox run.',
    demoRunning: 'Running deterministic All-Gates sandbox demo...',
    demoDlJson: 'Download Demo JSON',
    demoComparison: 'Pareto outcome',
    demoFailClosed: 'Fail-closed without approval',
    demoStopState: 'Emergency stop state',
    demoStopEnforced: 'Emergency stop enforced',
    demoBlockedReason: 'Blocked reason',
    demoShadowCmp: 'Shadow comparison',
    demoCanaryRes: 'Canary simulation',
    demoLiveAttempt: 'Live execution attempt',
    demoSimBal: 'SIM ledger balances',
    demoProtected: 'Protected safety refusal',

    pgTitle: 'Interactive 20-NAND circuit playground',
    pgHint: 'Test any (amount, cap) pair through the compiled 20-NAND TAP-02 netlist and caller-side domain guard (0-15).',
    pgAmountLabel: 'Amount (0-15; try 16 for fail-closed)',
    pgCapLabel: 'Cap (0-15)',
    pgEvalBtn: 'Evaluate 20-NAND circuit',
    pgPresetAllow: '5 <= 10 (Allow)',
    pgPresetDeny: '12 <= 10 (Deny)',
    pgPresetOod: '16 <= 10 (Out of range)',
    pgRunning: 'Evaluating 20-NAND TAP-02 netlist...',
    pgAgree: 'NAND and reference agree',
    pgDisagree: 'Mismatch detected',
    pgInputs: 'Inputs',
    pgPacked: 'LSB-first packed input',
    pgCircuit: 'Circuit output',

    yes: 'yes',
    no: 'no',
    none: 'none',
  },

  bn: {
    wTitle: 'শুধু-পঠন পর্যবেক্ষণ',
    wNetwork: 'নেটওয়ার্ক',
    wProcessor: 'প্রসেসর',
    wCircuit: 'সার্কিট আইডি',
    wInterval: 'বিরতি (৩০–৯০০ সেকেন্ড)',
    wOnceBtn: 'একবার পরীক্ষা করুন',
    wStartBtn: 'পর্যবেক্ষণ শুরু',
    wStopBtn: 'থামান',
    wHeading: 'সর্বশেষ পর্যবেক্ষণ',
    wEmpty: 'এখনও শুরু হয়নি।',
    wUseVerified: "পর্যবেক্ষণের ভিত্তি বানান",
    wPolicy: "শুরু চাপলে পর্যবেক্ষণ চলবে। ট্যাব আড়ালে গেলে থামবে, ফিরলে আবার চলবে। FAIL, UNKNOWN বা সীমা অতিক্রম করলে বন্ধ হবে। শুধু বিরতি মনে রাখা হয়।",
    wLogTitle: "এই লক্ষ্যের শেষ ২০টি পরীক্ষা",
    wBound: "ভিত্তি {hash}… · ব্লক {block}",
    wBlock: "ব্লক",
    wRange: "৩০–৯০০ সেকেন্ড বেছে নিন।",
    wRate: "হারসীমা অতিক্রম করায় পর্যবেক্ষণ বন্ধ।",
    wFailed: "পরীক্ষা ব্যর্থ বা অসম্পূর্ণ, পর্যবেক্ষণ বন্ধ।",
    wNext: "{seconds} সেকেন্ড পরে পরের পরীক্ষা",
    wStopped: "বন্ধ",
    wPaused: "ট্যাব আড়ালে থাকায় স্থগিত",
    vRpcHint: "BSC-তে প্রথমে PublicNode ব্যবহৃত হয়। শুধু সার্বজনীন HTTPS ডোমেইন দিন, পাথ বা কী নয়। ডোমেইন রিপোর্টে থাকবে। ত্রুটিতে নোড বদলাবে না।",
    vBadRpc: "পাথ, কী বা কোয়েরি ছাড়া সার্বজনীন HTTPS RPC ডোমেইন দিন।",
    wHint: "চেইন একবার বা নির্দিষ্ট বিরতিতে পরীক্ষা করুন। পরিবর্তন ধরতে যাচাই করা ভিত্তি দিন। OK নিরাপত্তার প্রমাণ নয়।",
    vLoad3151: "BSC #3151 · POPCOUNT8 লোড করুন",
    vPresetNotice: "BSC 56 এর প্রসেসর, সার্কিট নম্বর, স্পেক এবং পাবলিক RPC লোড হবে। যাচাই বাটন চাপলেই চেইন থেকে তথ্য পড়া হবে।",
    vBadProcessor: "TapeOut প্রসেসর কন্ট্রাক্টের ঠিকানা দিন (0x ও ৪০টি হেক্স অঙ্ক) অথবা উপরের প্রিসেট নিন। শুধু সার্কিট নম্বর যথেষ্ট নয়।",
    vBadId: "সার্কিট আইডি 1 থেকে 9007199254740991 এর মধ্যে পূর্ণ সংখ্যা হতে হবে।",
    vOpen: "ভেরিফায়ার খুলুন",
    vNoBase: "বেসলাইন নেই। যাচাই করা রিপোর্ট বেছে নিন।",
    vNoCurrent: "বর্তমান ফর্মের জন্য কোনো ফল নেই।",
    vRunning: "যাচাই চলছে…",
    vCancelled: "যাচাই বাতিল হয়েছে।",
    vFactoryRisk: "ফ্যাক্টরির বাস্তবায়ন নির্ধারিত তালিকার সঙ্গে মেলেনি। লজিক মিললেও এই সতর্কতা বহাল থাকবে।",
    htmlLang: 'bn',
    docTitle: 'TapeMind OS এবং ভেরিফায়ার',
    skip: 'মূল বিষয়বস্তুতে যান',
    brandTitle: 'TapeMind OS',
    brandSub: 'স্থানীয় স্যান্ডবক্স এবং ভেরিফায়ার',
    navGroupOs: 'TapeMind OS',
    navGroupVerifier: 'সার্কিট ভেরিফায়ার',
    navOverview: 'সারসংক্ষেপ',
    navDemo: 'সব গেট ডেমো',
    navGate3: 'গেট ৩ Guardian',
    navGate4: 'গেট ৪ শ্যাডো',
    navGate5: 'গেট ৫ ডেমো',
    navWorkflow: 'OS ওয়ার্কফ্লো',
    navWorkflowBadge: 'ZH/EN/BN',
    navRoles: 'রোল ইউনিট',
    navArena: 'Arena (গেট ২)',
    navQualify: 'যোগ্যতা ও স্থানীয় পণ্য',
    navVerify: 'যাচাই করুন',
    navWatch: 'ওয়াচার',
    navCandidate: 'স্থানীয় ক্যান্ডিডেট',
    navReady: 'রিলিজ প্রস্তুতি',
    navLimits: 'সীমাবদ্ধতা ও উৎস',
    navGroupWallet: 'ওয়ালেট',
    navWallet: 'টেস্টনেট ওয়ালেট',
    sidebarLiveDisabled: 'লাইভ অ্যাকশন: নিষ্ক্রিয়',
    sidebarVersion: 'সংস্করণ',
    badgeSandbox: 'স্থানীয় স্যান্ডবক্স',
    badgeLiveReadOnly: 'শুধু পড়ার মোড',
    badgeMock: 'মক ডেটা',
    scopeBoundaryLabel: 'সীমা:',
    scopeDisclaimer: 'পাবলিক নোড থেকে সরাসরি BSC তথ্য আসে। পর্যালোচনা এই সেশনে সীমিত। সিমুলেশন আলাদা স্যান্ডবক্সে চলে। এখানে স্বাক্ষর, লেনদেন বা নিরাপত্তা অডিট হয় না।',
    footerText: 'TapeMind একটি স্বতন্ত্র কমিউনিটি টুল। TapeOut-এর সঙ্গে সংশ্লিষ্ট নয়। এখানে শুধু তথ্য যাচাই ও সিমুলেশন চলে।',

    tabs: {
      'tab-overview': ['TapeMind OS সারসংক্ষেপ', '৭৩টি রোল ইউনিট, ওয়ার্কফ্লো, Arena তুলনা এবং রিড-অনলি সার্কিট ভেরিফায়ার স্যান্ডবক্স'],
      'tab-demo': ['সব গেট ইন্টারঅ্যাক্টিভ স্যান্ডবক্স ডেমো (গেট ০-১ থেকে পরবর্তী)', 'একটি যাচাইযোগ্য স্যান্ডবক্স রানে গেট ০-১, গেট ২ Arena, Guardian, জরুরি স্টপ, সিমুলেটেড এক্সিকিউটর, Evolver/RSI এবং DAO/ইকোনমি চালান'],
      'tab-gate3': ['গেট ৩ · Guardian ও মানব কনসোল', 'প্রমাণ দেখুন অথবা আলাদা স্যান্ডবক্সে অনুমোদন পরীক্ষা করুন।'],
      'tab-gate4': ['গেট ৪ · শ্যাডো তুলনা', 'স্থানীয় ফলাফলের সঙ্গে BSC তথ্য তুলনা বা সিমুলেটেড বাজেট পরীক্ষা করুন।'],
      'tab-gate5': ['গেট ৫ ডেমো: শেখা ও উন্নতি প্রস্তাব', 'স্থানীয় স্যান্ডবক্সে Evolver, RSI (সুরক্ষিত উপাদান প্রত্যাখ্যান), Dream, Time-Travel, Agent School, Teacher, Mirror ও Queen চালান'],
      'tab-workflow': ['OS ওয়ার্কফ্লো (বাংলা / ইংরেজি / চীনা)', 'লক্ষ্য থেকে শেখার প্রস্তাব: Translator, Brain, Architect, NAND, Arena, Verifier, Watcher এবং Guardian'],
      'tab-roles': ['৭৩টি রোল ইউনিট', 'ম্যানিফেস্ট, অনুমতি, গেট অবস্থান দেখুন এবং স্থানীয় স্যান্ডবক্সে যেকোনো ইউনিট চালান'],
      'tab-arena': ['Arena (গেট ২)', '৪-বিট সীমা নীতির জন্য NAND সংখ্যা ও লজিক গভীরতার স্থানীয় প্যারেটো তুলনা'],
      'tab-qualify': ['যোগ্যতা যাচাই ও স্থানীয় পণ্য', 'স্যান্ডবক্স সিমুলেশন সিদ্ধান্ত এবং RelayWatch, TapeTrust ও Self-Healing পরীক্ষা'],
      'tab-verify': ['সার্কিট ভেরিফায়ার', 'রিড-অনলি eth_call, মক নোড বা স্থানীয় TAP-02 নেটলিস্ট যাচাইকরণ'],
      'tab-watch': ['রিড-অনলি ওয়াচার', 'যাচাইকৃত বেসলাইনের বিপরীতে পর্যবেক্ষণযোগ্য সংকেত পোল করুন'],
      'tab-candidate': ['স্থানীয় ক্যান্ডিডেট', 'ব্রাউজারে ৪-বিট amount <= cap নীতি কম্পাইল ও ২৫৬/২৫৬ যাচাই করুন'],
      'tab-ready': ['রিলিজ প্রস্তুতি', 'রিলিজ মালিকদের জন্য পরামর্শমূলক চেকলিস্ট; স্বয়ংক্রিয় অনুমোদন করে না'],
      'tab-limits': ['সীমাবদ্ধতা ও উৎস', 'প্রাথমিক উৎস রেফারেন্স, পরিসরের সীমা এবং নথিভুক্ত অনুমান'],
    },

    statRolesLabel: 'রোল ইউনিট',
    statRolesDelta: '৪২ নির্ধারিত, ২৭ টেমপ্লেট, ৪ মানব-নিয়ন্ত্রিত',
    statTestsLabel: 'স্বয়ংক্রিয় পরীক্ষা',
    statTestsDelta: 'স্থানীয় পরীক্ষা · Debian 13.7',
    statGate2Label: 'গেট ২ অবস্থা',
    statGate2Value: 'সীমিত পরিসরে সম্পূর্ণ',
    statGate2Delta: 'শুধুমাত্র ৪-বিট amount <= cap এর জন্য সম্পূর্ণ',
    overviewGoal: 'BSC সার্কিট যাচাই করুন',
    overviewSteps: 'প্রসেসর ও সার্কিট যাচাই করে পরিবর্তন দেখুন, প্রমাণ পর্যালোচনা ও ফলাফল তুলনা করুন। অ্যাকাউন্টের প্রয়োজন নেই।',
    jumpWatch: 'G1 পর্যবেক্ষণ',
    jumpGate4: 'গেট ৪ শ্যাডো',
    checkOther: 'অন্য BSC সার্কিট যাচাই করুন',
    viewRecord: 'প্রমাণ দেখুন',
    lastCheck: 'ভেরিফায়ারের সর্বশেষ মিলের ব্লক',
    statGate3Label: 'গেট ৩ Guardian',
    statGate3Value: 'সবার জন্য যাচাই',
    statGate3Delta: 'শুধু পড়া যায় · প্রকাশ সীমিত',
    overviewGatesTitle: 'গেট অগ্রগতি ও বিল্ড অবস্থা',
    overviewRunsTitle: 'প্ল্যাটফর্ম যাচাইকরণ রান',
    overviewOpenTitle: 'প্রকাশের বাধা ও ইতিহাস',
    overviewOpenHint: 'এগুলো আগের পর্যবেক্ষণ। বর্তমান তথ্যের জন্য লাইভ যাচাই করুন।',
    overviewNotBuiltTitle: 'তৈরি নয় বা নকশা অনুযায়ী নিষ্ক্রিয়',
    thGate: 'গেট',
    thComponent: 'উপাদান',
    thStatus: 'অবস্থা',
    thScope: 'পরিসর',
    gateStatus: {
      LIVE_READ_ONLY: 'লাইভ তথ্য',
      PUBLIC_REVIEW: 'উন্মুক্ত পর্যালোচনা',
      SHADOW_READ_ONLY: 'লাইভ তুলনা',
      PROTOTYPE: 'প্রোটোটাইপ',
      COMPLETE_SCOPED: 'সম্পূর্ণ (৪-বিট পরিসর)',
      NOT_COMPLETE: 'অসম্পূর্ণ',
      SANDBOX_ONLY: 'শুধু স্যান্ডবক্স',
      PROPOSAL_ONLY: 'শুধু প্রস্তাব',
      LOCAL_SAFE_ONLY: 'স্থানীয় নিরাপদ রূপ',
    },
    notBuiltStatus: { NOT_BUILT: 'তৈরি নয়', DISABLED_BY_DESIGN: 'নিষ্ক্রিয়' },
    severityUnresolved: 'অমীমাংসিত',

    jumpDemo: 'সব গেট ডেমো চালান',
    jumpGate3: 'গেট ৩ Guardian খুলুন',
    jumpWorkflow: 'OS ওয়ার্কফ্লো খুলুন',
    jumpRoles: '৭৩টি রোল ইউনিট দেখুন',
    jumpArena: 'গেট ২ Arena খুলুন',
    jumpVerify: 'সার্কিট ভেরিফায়ার খুলুন',

    g3FormTitle: 'গেট ৩: স্থানীয় Guardian ও মানব কনসোল ডেমো',
    g3FormHint: 'প্রথমে মানব অনুমোদন ছাড়া Guardian ফেইল-ক্লোজড ব্লক করে তা প্রমাণ করে, তারপর আপনার নির্বাচিত অনুমোদন, ওয়াচ অবস্থা, মানব ভেটো ও রোল ০৮ জরুরি স্টপসহ ১০টি Guardian চেক চালায়। লাইভ অ্যাকশন স্থায়ীভাবে নিষ্ক্রিয়।',
    g3OperatorLabel: 'নামধারী মানব অপারেটর (প্রত্যাখ্যান পরীক্ষা করতে খালি রাখুন)',
    g3ActionLabel: 'Guardian অ্যাকশন পরিসর',
    g3ActRelease: 'release (live.release)',
    g3ActPromote: 'promotion (live.promote)',
    g3ActTapeout: 'tapeout (live.tapeout)',
    g3ApprovalModeLabel: 'মানব অনুমোদন পরীক্ষার মোড',
    g3ModeValid: 'বৈধ HMAC অনুমোদন (ELIGIBLE_LIVE_ACTION_DISABLED)',
    g3ModeNone: 'কোনো অনুমোদন নয় (ফেইল-ক্লোজড BLOCKED)',
    g3ModeForged: 'নকল অনুমোদন (পরিবর্তিত স্বাক্ষরকারী, BLOCKED)',
    g3ModeExpired: 'মেয়াদোত্তীর্ণ অনুমোদন (সময় অতিক্রান্ত, BLOCKED)',
    g3WatchProcLabel: 'ওয়াচার বেসলাইন প্রসেসর',
    g3LegendControls: 'মানব কনসোল নিয়ন্ত্রণ',
    g3VetoLabel: 'এই নির্দিষ্ট রিলিজ বিষয়ে মানব ভেটো প্রয়োগ করুন',
    g3StopLabel: 'Guardian-এর আগে রোল ০৮ জরুরি স্টপ চালু করুন',
    g3ResumeLabel: 'Guardian-এর আগে নামধারী মানুষ হিসেবে জরুরি স্টপ পুনরায় চালু করুন',
    g3RunBtn: 'গেট ৩ Guardian ডেমো চালান',
    g3Heading: 'গেট ৩ Guardian ১০-চেক ট্রেস',
    g3Empty: 'ফেইল-ক্লোজড ব্লকিং, ১০টি Guardian চেক, জরুরি স্টপ, Super, King, Audit Trail ও Doctor দেখতে "গেট ৩ Guardian ডেমো চালান" চাপুন।',
    g3Running: 'স্থানীয় স্যান্ডবক্সে গেট ৩ Guardian ডেমো চলছে…',
    g3DlJson: 'গেট ৩ JSON ডাউনলোড করুন',
    g3SecBaseline: 'ফেইল-ক্লোজড প্রমাণ ও মানব কনসোল অবস্থা',
    g3ApprovalUsed: 'ব্যবহৃত অনুমোদন মোড',
    g3VetoState: 'মানব ভেটো প্রয়োগকৃত',
    g3SecChecks: 'Guardian নির্ধারিত চেক ({n})',
    g3ThCheck: 'চেক',
    g3ThDetail: 'বিবরণ',
    g3SecGov: 'গেট ৩ গভর্নেন্স ও স্বাস্থ্য (Super, King, Audit Trail, Doctor)',

    g4FormTitle: 'গেট ৪: Shadow ও সিমুলেটেড এক্সিকিউশন ডেমো',
    g4FormHint: 'স্থানীয় স্যান্ডবক্সে Oracle, Gas-Fee, Shadow, সীমিত এক্সিকিউটর, দৈনিক SIM বাজেট সীমা, জরুরি স্টপ, Phoenix ও Healer চালান।',
    g4RunBtn: 'গেট ৪ ডেমো চালান',
    g4Heading: 'গেট ৪ এক্সিকিউশন ট্রেস',
    g4Empty: 'Shadow তুলনা, SIM বাজেট সীমা, লাইভ লকআউট, Phoenix ও Healer পরীক্ষা করতে "গেট ৪ ডেমো চালান" চাপুন।',
    g4Running: 'স্থানীয় স্যান্ডবক্সে গেট ৪ ডেমো চলছে…',
    g4DlJson: 'গেট ৪ JSON ডাউনলোড করুন',

    g5FormTitle: 'গেট ৫: শেখা ও উন্নতি প্রস্তাব ডেমো',
    g5FormHint: 'বিচ্ছিন্ন স্যান্ডবক্সে Evolver, RSI (সুরক্ষিত উপাদান প্রত্যাখ্যান), Dream, Time-Travel, Agent School, Teacher, Mirror ও Queen চালান।',
    g5RunBtn: 'গেট ৫ ডেমো চালান',
    g5Heading: 'গেট ৫ প্রস্তাব ট্রেস',
    g5Empty: 'Evolver, RSI, Dream, Time-Travel, Agent School, Teacher, Mirror ও Queen চালাতে "গেট ৫ ডেমো চালান" চাপুন।',
    g5Running: 'স্থানীয় স্যান্ডবক্সে গেট ৫ ডেমো চলছে…',
    g5DlJson: 'গেট ৫ JSON ডাউনলোড করুন',
    demoTitle: 'সব গেট ইন্টারঅ্যাক্টিভ স্যান্ডবক্স ডেমো',
    demoBanner: 'স্থানীয় স্যান্ডবক্স ডেমো: গেট ২ ৪-বিট amount <= cap পরিসরে সম্পূর্ণ; গেট ৩, ৪, ৫ এবং পরবর্তী ধাপ অস্থায়ী স্থানীয় স্যান্ডবক্সে চলে এবং লাইভ অ্যাকশন নিষ্ক্রিয়।',
    demoGoalLabel: 'নীতি লক্ষ্য (বাংলা, ইংরেজি বা চীনা)',
    demoOperatorLabel: 'নামধারী মানব অপারেটর',
    demoPayLabel: 'গেট ৪ SIM পেমেন্ট (১-২০; সীমা ১০)',
    demoWatchLabel: 'গেট ১/৩ ওয়াচ প্রসেসর',
    demoLegendToggles: 'ইন্টারঅ্যাক্টিভ নিরাপত্তা ও গভর্নেন্স সুইচ',
    demoTriggerStop: 'গেট ৪-এর আগে জরুরি স্টপ চালু করুন (রোল ০৮)',
    demoDaoVeto: 'Agent DAO প্রস্তাবে মানব ভেটো প্রয়োগ করুন (পরবর্তী)',
    demoInjectFault: 'ক্যান্ডিডেট ত্রুটি ইনজেক্ট করুন (Circuit Doctor পরীক্ষা)',
    demoRunBtn: 'সব গেট ডেমো চালান',
    demoHeading: 'গেট ০-১ থেকে পরবর্তী ধাপের লাইভ ট্রেস',
    demoEmpty: 'একটি যাচাইযোগ্য স্থানীয় স্যান্ডবক্সে গেট ০-১ থেকে পরবর্তী ধাপ পর্যন্ত সব রোল ইউনিট চালাতে "সব গেট ডেমো চালান" চাপুন।',
    demoRunning: 'স্থানীয় স্যান্ডবক্সে সব গেট ডেমো চলছে…',
    demoDlJson: 'ডেমো JSON ডাউনলোড করুন',
    demoComparison: 'প্যারেটো ফলাফল',
    demoFailClosed: 'অনুমোদন ছাড়া ফেইল-ক্লোজড',
    demoStopState: 'জরুরি স্টপ অবস্থা',
    demoStopEnforced: 'জরুরি স্টপ কার্যকর',
    demoBlockedReason: 'ব্লকের কারণ',
    demoShadowCmp: 'Shadow তুলনা',
    demoCanaryRes: 'Canary সিমুলেশন',
    demoLiveAttempt: 'লাইভ এক্সিকিউশন চেষ্টা',
    demoSimBal: 'SIM লেজার ব্যালেন্স',
    demoProtected: 'সুরক্ষিত উপাদান প্রত্যাখ্যান',

    pgTitle: 'ইন্টারঅ্যাক্টিভ 20-NAND সার্কিট প্লেগ্রাউন্ড',
    pgHint: 'কম্পাইল করা 20-NAND TAP-02 নেটলিস্ট এবং কলার-সাইড ডোমেইন গার্ড (০-১৫) পরীক্ষা করতে যেকোনো (amount, cap) দিন।',
    pgAmountLabel: 'পরিমাণ amount (০-১৫; সীমা-বহির্ভূত পরীক্ষার জন্য ১৬ দিন)',
    pgCapLabel: 'সীমা cap (০-১৫)',
    pgEvalBtn: '20-NAND সার্কিট যাচাই করুন',
    pgPresetAllow: '৫ <= ১০ (অনুমতি)',
    pgPresetDeny: '১২ <= ১০ (প্রত্যাখ্যান)',
    pgPresetOod: '১৬ <= ১০ (সীমার বাইরে)',
    pgRunning: '20-NAND TAP-02 নেটলিস্ট যাচাই হচ্ছে…',
    pgAgree: 'নেটলিস্ট ও রেফারেন্স মিলেছে',
    pgDisagree: 'অমিল ধরা পড়েছে',
    pgInputs: 'ইনপুট',
    pgPacked: 'LSB-প্রথম প্যাকড ইনপুট',
    pgCircuit: 'সার্কিট আউটপুট',

    yes: 'হ্যাঁ',
    no: 'না',
    none: 'কিছুই না',
  },
};

let currentLang = 'zh';
const listeners = new Set();

function resolveInitialLang() {
  try {
    const q = new URLSearchParams(window.location.search).get('lang');
    if (q && SUPPORTED.includes(q.toLowerCase())) return q.toLowerCase();
  } catch { /* ignore */ }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved && SUPPORTED.includes(saved)) return saved;
  } catch { /* ignore */ }
  return 'zh';
}

export function getLang() {
  return currentLang;
}

export function t(key, vars = null) {
  const pack = DICT[currentLang] ?? DICT.en;
  let val = pack[key] ?? DICT.en[key] ?? key;
  if (typeof val === 'string' && vars) {
    for (const [k, v] of Object.entries(vars)) {
      val = val.replaceAll(`{${k}}`, String(v));
    }
  }
  return val;
}

export function tabMeta(tabId) {
  return (DICT[currentLang]?.tabs?.[tabId]) ?? DICT.en.tabs[tabId] ?? ['', ''];
}

export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function setText(id, key) {
  const n = document.getElementById(id);
  if (n) n.textContent = t(key);
}

function setSelText(selector, key) {
  const n = document.querySelector(selector);
  if (n) n.textContent = t(key);
}

function setLabelFor(forId, key) {
  const n = document.querySelector(`label[for="${forId}"]`);
  if (n) n.textContent = t(key);
}

function setCheckboxLabel(inputId, key) {
  const inp = document.getElementById(inputId);
  if (!inp || !inp.parentElement) return;
  const label = inp.parentElement;
  for (const node of [...label.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) node.remove();
  }
  label.append(document.createTextNode(' ' + t(key)));
}

function setOptionText(selectId, value, key) {
  const opt = document.querySelector(`#${selectId} option[value="${value}"]`);
  if (opt) opt.textContent = t(key);
}

export function applyStaticTranslations() {
  document.documentElement.lang = t('htmlLang');
  document.title = t('docTitle');

  setSelText('.skip', 'skip');
  setSelText('.brand-title', 'brandTitle');
  setSelText('.brand-sub', 'brandSub');

  const groupLabels = document.querySelectorAll('.nav-group-label');
  if (groupLabels[0]) groupLabels[0].textContent = t('navGroupOs');
  if (groupLabels[1]) groupLabels[1].textContent = t('navGroupVerifier');
  if (groupLabels[2]) groupLabels[2].textContent = t('navGroupWallet');

  const navMap = [
    ['tab-overview', 'navOverview'],
    ['tab-demo', 'navDemo'],
    ['tab-gate3', 'navGate3'],
    ['tab-gate4', 'navGate4'],
    ['tab-gate5', 'navGate5'],
    ['tab-workflow', 'navWorkflow'],
    ['tab-roles', 'navRoles'],
    ['tab-arena', 'navArena'],
    ['tab-qualify', 'navQualify'],
    ['tab-verify', 'navVerify'],
    ['tab-watch', 'navWatch'],
    ['tab-candidate', 'navCandidate'],
    ['tab-ready', 'navReady'],
    ['tab-limits', 'navLimits'],
    ['nav-wallet', 'navWallet'],
  ];
  for (const [id, key] of navMap) {
    const span = document.querySelector(`#${id} > span:first-of-type`);
    if (span) span.textContent = t(key);
  }
  const wfBadge = document.querySelector('#tab-workflow .nav-count');
  if (wfBadge) wfBadge.textContent = t('navWorkflowBadge');

  const footDivs = document.querySelectorAll('.sidebar-foot > div');
  if (footDivs[0]) footDivs[0].textContent = t('sidebarLiveDisabled');
  if (footDivs[1]) {
    const verSpan = document.getElementById('ver');
    const verText = verSpan ? verSpan.textContent : '';
    footDivs[1].replaceChildren(document.createTextNode(`${t('sidebarVersion')} `), verSpan || document.createTextNode(verText));
  }

  setSelText('.mode-badge.sandbox', 'badgeSandbox');
  setSelText('.disclaimer-bar > strong', 'scopeBoundaryLabel');
  setText('disclaimerText', 'scopeDisclaimer');
  setSelText('.foot > span', 'footerText');

  // Overview
  const statLabels = document.querySelectorAll('#overviewStats .stat-label');
  const statDeltas = document.querySelectorAll('#overviewStats .stat-delta');
  const statVals = document.querySelectorAll('#overviewStats .stat-value');
  if (statLabels[0]) statLabels[0].textContent = t('statRolesLabel');
  if (statDeltas[0]) statDeltas[0].textContent = t('statRolesDelta');
  if (statLabels[1]) statLabels[1].textContent = t('statTestsLabel');
  if (statDeltas[1]) statDeltas[1].textContent = t('statTestsDelta');
  if (statLabels[2]) statLabels[2].textContent = t('statGate2Label');
  if (statVals[2]) statVals[2].textContent = t('statGate2Value');
  if (statDeltas[2]) statDeltas[2].textContent = t('statGate2Delta');
  if (statLabels[3]) statLabels[3].textContent = t('statGate3Label');
  if (statVals[3]) statVals[3].textContent = t('statGate3Value');
  if (statDeltas[3]) statDeltas[3].textContent = t('statGate3Delta');

  const ovCards = document.querySelectorAll('#panel-overview .grid-overview .card');
  if (ovCards[0]) {
    const h2 = ovCards[0].querySelector('h2');
    const h3 = ovCards[0].querySelector('h3');
    if (h2) h2.textContent = t('overviewGatesTitle');
    if (h3) h3.textContent = t('overviewRunsTitle');
  }
  if (ovCards[1]) {
    const h2 = ovCards[1].querySelector('h2');
    const hint = ovCards[1].querySelector('p.hint');
    const h3 = ovCards[1].querySelector('h3');
    if (h2) h2.textContent = t('overviewOpenTitle');
    if (hint) hint.textContent = t('overviewOpenHint');
    if (h3) h3.textContent = t('overviewNotBuiltTitle');
  }
  for (const id of ['overviewGoal','overviewSteps','jumpWatch','jumpGate4']) setText(id,id);
  for (const id of ['g3Verify','g4Verify']) setText(id,'checkOther');
  setText('jumpDemo', 'jumpDemo');
  setText('jumpGate3', 'jumpGate3');
  setText('jumpWorkflow', 'jumpWorkflow');
  setText('jumpRoles', 'jumpRoles');
  setText('jumpArena', 'jumpArena');
  setText('jumpVerify', 'jumpVerify');

  // All-Gates Demo
  setSelText('#demoForm > h2', 'demoTitle');
  setText('demoBanner', 'demoBanner');
  setLabelFor('demoGoal', 'demoGoalLabel');
  setText('demoPresetZh', 'wfPresetZh');
  setText('demoPresetEn', 'wfPresetEn');
  setText('demoPresetBn', 'wfPresetBn');
  setLabelFor('demoOperator', 'demoOperatorLabel');
  setLabelFor('demoPayAmount', 'demoPayLabel');
  setLabelFor('demoWatchProc', 'demoWatchLabel');
  setOptionText('demoWatchProc', 'sim:processor-1', 'wfWatchProc1');
  setOptionText('demoWatchProc', 'sim:processor-2', 'wfWatchProc2');
  setSelText('#demoForm fieldset legend', 'demoLegendToggles');
  setCheckboxLabel('demoTriggerStop', 'demoTriggerStop');
  setCheckboxLabel('demoDaoVeto', 'demoDaoVeto');
  setCheckboxLabel('demoInjectFault', 'demoInjectFault');
  setText('demoRunBtn', 'demoRunBtn');
  setText('demoHeading', 'demoHeading');
  setText('demoEmpty', 'demoEmpty');

  // Gate 3 Demo
  setText('g3FormTitle', 'g3FormTitle');
  setText('g3FormHint', 'g3FormHint');
  setLabelFor('g3Operator', 'g3OperatorLabel');
  setLabelFor('g3Action', 'g3ActionLabel');
  setOptionText('g3Action', 'release', 'g3ActRelease');
  setOptionText('g3Action', 'promotion', 'g3ActPromote');
  setOptionText('g3Action', 'tapeout', 'g3ActTapeout');
  setLabelFor('g3ApprovalMode', 'g3ApprovalModeLabel');
  setOptionText('g3ApprovalMode', 'valid', 'g3ModeValid');
  setOptionText('g3ApprovalMode', 'none', 'g3ModeNone');
  setOptionText('g3ApprovalMode', 'forged', 'g3ModeForged');
  setOptionText('g3ApprovalMode', 'expired', 'g3ModeExpired');
  setLabelFor('g3WatchProc', 'g3WatchProcLabel');
  setOptionText('g3WatchProc', 'sim:processor-1', 'wfWatchProc1');
  setOptionText('g3WatchProc', 'sim:processor-2', 'wfWatchProc2');
  setText('g3LegendControls', 'g3LegendControls');
  setCheckboxLabel('g3Veto', 'g3VetoLabel');
  setCheckboxLabel('g3Stop', 'g3StopLabel');
  setCheckboxLabel('g3Resume', 'g3ResumeLabel');
  setText('g3RunBtn', 'g3RunBtn');
  setText('g3Heading', 'g3Heading');
  setText('g3Empty', 'g3Empty');

  // Gate 4 Demo
  setText('g4FormTitle', 'g4FormTitle');
  setText('g4FormHint', 'g4FormHint');
  setLabelFor('g4Amount', 'g4AmountLabel');
  setLabelFor('g4TxCount', 'g4TxCountLabel');
  setLabelFor('g4PerTx', 'g4PerTxLabel');
  setLabelFor('g4Daily', 'g4DailyLabel');
  setLabelFor('g4Recipient', 'g4RecipientLabel');
  setOptionText('g4Recipient', 'sim:vendor', 'g4RecVendor');
  setOptionText('g4Recipient', 'sim:unlisted', 'g4RecUnlisted');
  setLabelFor('g4Operator', 'g4OperatorLabel');
  setText('g4LegendKill', 'g4LegendKill');
  setCheckboxLabel('g4Stop', 'g4StopLabel');
  setText('g4RunBtn', 'g4RunBtn');
  setText('g4Heading', 'g4Heading');
  setText('g4Empty', 'g4Empty');

  // Gate 5 Demo
  setText('g5FormTitle', 'g5FormTitle');
  setText('g5FormHint', 'g5FormHint');
  setLabelFor('g5Nand', 'g5NandLabel');
  setLabelFor('g5DreamCount', 'g5DreamLabel');
  setLabelFor('g5RsiTarget', 'g5RsiTargetLabel');
  setOptionText('g5RsiTarget', 'generator', 'g5RsiGen');
  setOptionText('g5RsiTarget', 'guardian', 'g5RsiGuard');
  setOptionText('g5RsiTarget', 'verifier', 'g5RsiVer');
  setOptionText('g5RsiTarget', 'emergency-stop', 'g5RsiStop');
  setText('g5LegendConsent', 'g5LegendConsent');
  setCheckboxLabel('g5MirrorConsent', 'g5ConsentLabel');
  setText('g5RunBtn', 'g5RunBtn');
  setText('g5Heading', 'g5Heading');
  setText('g5Empty', 'g5Empty');

  // Workflow
  setSelText('#wfForm > h2', 'wfFormTitle');
  setSelText('#wfForm > p.hint', 'wfFormHint');
  setLabelFor('wfGoal', 'wfGoalLabel');
  setText('wfPresetZh', 'wfPresetZh');
  setText('wfPresetEn', 'wfPresetEn');
  setText('wfPresetBn', 'wfPresetBn');
  setLabelFor('wfOperator', 'wfOperatorLabel');
  const wfOp = document.getElementById('wfOperator');
  if (wfOp) wfOp.placeholder = t('wfOperatorPlaceholder');
  setLabelFor('wfMaxVariants', 'wfMaxVariantsLabel');
  setSelText('#wfForm fieldset legend', 'wfLegendDecisions');
  setCheckboxLabel('wfAppPolicy', 'wfAppPolicy');
  setCheckboxLabel('wfAppRelease', 'wfAppRelease');
  setCheckboxLabel('wfAppPromote', 'wfAppPromote');
  setLabelFor('wfWatchProc', 'wfWatchProcLabel');
  setOptionText('wfWatchProc', 'sim:processor-1', 'wfWatchProc1');
  setOptionText('wfWatchProc', 'sim:processor-2', 'wfWatchProc2');
  setLabelFor('wfFault', 'wfFaultLabel');
  setOptionText('wfFault', '0', 'wfFaultOff');
  setOptionText('wfFault', '1', 'wfFaultOn');
  setText('wfRunBtn', 'wfRunBtn');
  setText('wfHeading', 'wfHeading');
  setText('wfEmpty', 'wfEmpty');

  // Roles
  setSelText('#panel-roles .grid-roles > .card h2', 'rolesTitle');
  const rSearch = document.getElementById('roleSearch');
  if (rSearch) rSearch.placeholder = t('roleSearchPlaceholder');
  setOptionText('roleModeFilter', '', 'roleModeAll');
  setOptionText('roleModeFilter', 'deterministic', 'roleModeDet');
  setOptionText('roleModeFilter', 'llm-assisted', 'roleModeLlm');
  setOptionText('roleModeFilter', 'human-controlled', 'roleModeHuman');
  setOptionText('roleGateFilter', '', 'roleGateAll');
  setOptionText('roleGateFilter', 'Gate 1', 'roleGate1');
  setOptionText('roleGateFilter', 'Gate 2', 'roleGate2');
  setOptionText('roleGateFilter', 'Gate 3', 'roleGate3');
  setOptionText('roleGateFilter', 'Gate 4', 'roleGate4');
  setOptionText('roleGateFilter', 'Gate 5', 'roleGate5');
  setOptionText('roleGateFilter', 'Later (unnumbered)', 'roleGateLater');
  const roleThs = document.querySelectorAll('#panel-roles thead th');
  if (roleThs[1]) roleThs[1].textContent = t('thRole');
  if (roleThs[2]) roleThs[2].textContent = t('thMode');
  if (roleThs[3]) roleThs[3].textContent = t('thGate');
  if (roleThs[4]) roleThs[4].textContent = t('thPriority');
  setText('roleInspectorHeading', 'roleInspectorHeading');
  setText('roleInspectorEmpty', 'roleInspectorEmpty');

  // Arena
  setSelText('#panel-arena .grid > .card h2', 'arenaTitle');
  setSelText('#panel-arena .mock-banner', 'arenaBanner');
  const arenaPs = document.querySelectorAll('#panel-arena .grid > .card > p');
  if (arenaPs[1]) arenaPs[1].textContent = t('arenaDesc');
  const arenaLis = document.querySelectorAll('#panel-arena .grid > .card ul.list li');
  if (arenaLis[0]) arenaLis[0].textContent = t('arenaBullet1');
  if (arenaLis[1]) arenaLis[1].textContent = t('arenaBullet2');
  if (arenaLis[2]) arenaLis[2].textContent = t('arenaBullet3');
  if (arenaLis[3]) arenaLis[3].textContent = t('arenaBullet4');
  setText('arenaRunBtn', 'arenaRunBtn');
  setText('arenaHeading', 'arenaHeading');
  setText('arenaEmpty', 'arenaEmpty');

  // Qualify & products
  const qCards = document.querySelectorAll('#panel-qualify .grid-equal > .card');
  if (qCards[0]) {
    const h2 = qCards[0].querySelector('h2');
    const hint = qCards[0].querySelector('p.hint');
    if (h2) h2.textContent = t('qualTitle');
    if (hint) hint.textContent = t('qualHint');
  }
  if (qCards[1]) {
    const h2 = qCards[1].querySelector('h2');
    const hint = qCards[1].querySelector('p.hint');
    if (h2) h2.textContent = t('prodTitle');
    if (hint) hint.textContent = t('prodHint');
  }
  setLabelFor('qDecisions', 'qDecisionsLabel');
  setLabelFor('qSeed', 'qSeedLabel');
  setLabelFor('qPerTx', 'qPerTxLabel');
  setLabelFor('qDaily', 'qDailyLabel');
  setText('qualRunBtn', 'qualRunBtn');
  setText('prodRunBtn', 'prodRunBtn');
  setText('prodEmpty', 'prodEmpty');

  // Verify
  const vH2s = document.querySelectorAll('#verifyForm > h2');
  if (vH2s[0]) vH2s[0].textContent = t('vSec1');
  if (vH2s[1]) vH2s[1].textContent = t('vSec2');
  setText('load3151', 'vLoad3151');
  setText('presetNotice', 'vPresetNotice');
  setText('reviewTarget', 'vOpen');
  setLabelFor('network', 'vNetwork');
  setSelText('#sourceSet > legend', 'vLegendSource');
  const srcLabels = document.querySelectorAll('#sourceSet label.inline');
  if (srcLabels[0]) {
    const r = srcLabels[0].querySelector('input');
    srcLabels[0].replaceChildren(r, document.createTextNode(' ' + t('vSourceChain')));
  }
  if (srcLabels[1]) {
    const r = srcLabels[1].querySelector('input');
    srcLabels[1].replaceChildren(r, document.createTextNode(' ' + t('vSourceLocal')));
  }
  setLabelFor('rpc', 'vRpc');
  setSelText('#verifyForm .live-only p.hint', 'vRpcHint');
  setLabelFor('scenario', 'vScenario');
  setSelText('#verifyForm .mock-only p.hint', 'vScenarioHint');
  setLabelFor('example', 'vExample');
  setOptionText('example', '', 'vExampleChoose');
  setLabelFor('processor', 'vProcessor');
  setLabelFor('circuitId', 'vCircuitId');
  setLabelFor('netlistHex', 'vNetlistHex');
  setLabelFor('localNin', 'vLocalNin');
  setLabelFor('localNout', 'vLocalNout');
  setLabelFor('specPreset', 'vSpecPreset');
  setLabelFor('specText', 'vSpecText');
  setSelText('#verifyForm details summary', 'vLimitsSummary');
  setLabelFor('maxInputs', 'vMaxInputs');
  setCheckboxLabel('sampleOn', 'vSampleOn');
  setLabelFor('sampleCount', 'vSampleCount');
  setLabelFor('sampleSeed', 'vSampleSeed');
  setSelText('#verifyForm details p.hint', 'vSampleHint');
  setText('verifyBtn', 'vVerifyBtn');
  setText('cancelBtn', 'vCancelBtn');
  setText('resultHeading', 'vResultHeading');
  setText('resultEmpty', 'vResultEmpty');

  // Watch
  setSelText('#watchForm > h2', 'wTitle');
  setSelText('#watchForm > p.hint', 'wHint');
  setLabelFor('wNetwork', 'wNetwork');
  setLabelFor('wRpc', 'wRpc');
  setLabelFor('wProcessor', 'wProcessor');
  setLabelFor('wCircuit', 'wCircuit');
  setLabelFor('wInterval', 'wInterval');
  setText('wOnce', 'wOnceBtn');
  setText('wStart', 'wStartBtn');
  setText('wStop', 'wStopBtn');
  setText('wOpenVerify', 'vOpen');
  setText('wUseVerified', 'wUseVerified');
  setText('wLogTitle', 'wLogTitle');
  setText('wPolicy', 'wPolicy');
  setText('wReady', 'navReady');
  setText('watchHeading', 'wHeading');
  setText('watchEmpty', 'wEmpty');

  // Local candidate
  setSelText('#panel-candidate .grid > .card h2', 'cTitle');
  setSelText('#panel-candidate .mock-banner', 'cBanner');
  const cH3s = document.querySelectorAll('#panel-candidate .grid > .card h3');
  if (cH3s[0]) cH3s[0].textContent = t('cPolicyTitle');
  if (cH3s[1]) cH3s[1].textContent = t('cLimitsTitle');
  const cLists = document.querySelectorAll('#panel-candidate .grid > .card ul.list');
  if (cLists[0]) {
    const items = cLists[0].querySelectorAll('li');
    if (items[0]) items[0].textContent = t('cPolicy1');
    if (items[1]) items[1].textContent = t('cPolicy2');
    if (items[2]) items[2].textContent = t('cPolicy3');
    if (items[3]) items[3].textContent = t('cPolicy4');
  }
  if (cLists[1]) {
    const items = cLists[1].querySelectorAll('li');
    if (items[0]) items[0].textContent = t('cLimit1');
    if (items[1]) items[1].textContent = t('cLimit2');
    if (items[2]) items[2].textContent = t('cLimit3');
  }
  setText('candBtn', 'cBtn');
  setText('candHeading', 'cHeading');
  setText('candEmpty', 'cEmpty');

  // 20-NAND Playground
  setSelText('#candPlayground > h3', 'pgTitle');
  setSelText('#candPlayground > p.hint', 'pgHint');
  setLabelFor('pgAmount', 'pgAmountLabel');
  setLabelFor('pgCap', 'pgCapLabel');
  setText('pgEvalBtn', 'pgEvalBtn');
  setText('pgPresetAllow', 'pgPresetAllow');
  setText('pgPresetDeny', 'pgPresetDeny');
  setText('pgPresetOod', 'pgPresetOod');

  // Readiness
  setSelText('#panel-ready h2', 'rTitle');
  setSelText('#panel-ready p.hint', 'rHint');

  // Update active switcher button states
  for (const btn of document.querySelectorAll('.lang-btn')) {
    const active = btn.dataset.lang === currentLang;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.classList.toggle('is-active', active);
  }
}

export function setLang(lang) {
  if (!SUPPORTED.includes(lang)) return;
  currentLang = lang;
  try { window.localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
  applyStaticTranslations();
  for (const fn of listeners) fn(currentLang);
}

export function initI18n() {
  currentLang = resolveInitialLang();
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  }
  applyStaticTranslations();
  return currentLang;
}
