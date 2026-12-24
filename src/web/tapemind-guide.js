// Product help is independent of the circuit generator. Only answer known
// workflow questions, leaving design commands and electronics queries alone.
export function tapeMindGuide(prompt,lang='en'){
  if(typeof prompt!=='string'||!['en','zh'].includes(lang))return null;
  const q=prompt.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ')
    .replace(/\btape[ -]mind\b/g,'tapemind').replace(/[?.!。]+$/,'')
    .replace(/^(?:please |请问[, ]*|请)/,'').trim();
  if(!q)return null;
  const say=(en,zh)=>lang==='zh'?zh:en;
  const product=/\btapemind\b|\bcircuit studio\b|\b(?:this|your|the) (?:website|site|app|tool|platform)\b|本网站|本站|这个(?:网站|应用|平台)|电路工作室/.test(q);
  const help=/^(?:how|where|what|which|why|does|do|is|are|tell me|show me|help|explain|describe|introduce|teach me|can i|can tapemind)\b|如何|怎么|怎样|在哪|哪里|什么|能否|可以|介绍|功能|帮助|支持|吗$/.test(q);
  if(/^(?:(?:tapemind|circuit studio)[,: ]+)?(?:(?:can|could|would) you |help me )?(?:build|create|generate|make|design|draw|simulate|implement)\b|^(?:tapemind[, :]*请?)?(?:帮我|给我|用\s*tapemind\s*)?(?:生成|创建|制作|设计|搭建|画|实现)/.test(q))return null;
  if(!product&&/\b(?:python|windows|android|iphone|excel|word|chrome|safari|photoshop|javascript|html|css)\b/.test(q))return null;
  if(!help&&!product&&!/^(?:builder|templates|copilot|settings|my projects|language|website|features|模板|构建器|我的项目|设置|语言)$/.test(q))return null;

  // Handle precise actions before the general page descriptions.
  const builder=product||/\bbuilder\b|构建器|编辑器/.test(q);
  if(builder&&/\b(?:limits?|maximum|max|how many)\b|上限|最多/.test(q)&&/inputs?|gates?|输入|逻辑门|与非门/.test(q))
    return say('Builder accepts 1 to 8 inputs and 1 to 64 NAND gates. Each gate can use only constants, input pins or earlier gates.',
      '构建器支持 1 至 8 个输入和 1 至 64 个与非门。每个门只能接常量、输入端或前面的门。');
  if((product||/shortcut|快捷键/.test(q))&&/search|搜索/.test(q))
    return say('Select Search at the top or press Ctrl + K (Command + K on Mac). Type a page name and press Enter to open the first result.',
      '点击顶部的“搜索”或按 Ctrl + K（Mac 上按 Command + K），输入页面名称，按回车打开首条结果。');
  if(/(?:share|copy).*(?:design link|circuit link)|(?:复制|分享).*(?:电路|设计).*链接/.test(q))
    return say('Open Circuit passport and choose Copy design link. Anyone with the link can read the design and rule, so share only public designs.',
      '打开电路护照，点击“复制设计链接”。链接中包含设计与规则，请只分享可公开的内容。');
  if(/(?:download|offline|standalone|export).*(?:app|html)|(?:下载|离线|导出).*(?:应用|html)/.test(q)&&
     (builder||/circuit|电路/.test(q)))
    return say('In Builder, choose Build an app. Check the inputs in App builder and choose Download HTML. Open the downloaded file in a browser to run the calculator offline.',
      '在构建器中选择“构建应用”，检查输入，再点击“下载 HTML”。在浏览器中打开下载的文件即可离线运行。');
  if(/(?:favorite|star).*(?:project|version)|(?:项目|版本).*收藏|收藏.*(?:项目|版本)/.test(q))
    return say('In My projects, use the star beside a saved version to mark it as a favorite. Select the star again to remove the mark.',
      '在“我的项目”中点击已保存版本旁的星形按钮即可收藏，再点一次可取消收藏。');
  if(/delete.*(?:project version|saved version)|删除.*(?:项目|版本)/.test(q))
    return say('In My projects, find the version, select Delete version and confirm the project name and version number before accepting.',
      '打开“我的项目”，找到要删除的版本，点击“删除版本”，核对项目名称和版本号后再确认。');
  if(builder&&/delete.*gate|删除.*门/.test(q))
    return say('Disconnect the gate from later gates by changing their inputs first. Then select it and choose Delete gate. A circuit must keep at least one gate.',
      '请先更改后续门的输入，断开它们与该门的连接。再选中该门并点击“删除门”。电路至少要保留一个门。');
  if(builder&&/\b(?:undo|redo)\b|撤销|重做/.test(q))
    return say('On the Builder toolbar, select Undo to revert the last edit or Redo to restore it. Making another edit clears the redo history.',
      '在构建器工具栏中点击“撤销”可还原上一步，点击“重做”可恢复该操作。进行新编辑会清空重做记录。');
  if(builder&&/auto(?:matic(?:ally)?)?[- ]?(?:layout|arrange)|自动(?:排列|布局|整理)/.test(q))
    return say('Select Auto layout on the Builder toolbar to rearrange the gate positions without changing their wiring.',
      '点击构建器工具栏的“自动布局”，可重新排列逻辑门的位置，接线保持不变。');
  if(builder&&/step through|next gate|play gates|逐门|逐个.*门|播放/.test(q))
    return say('Below the board, choose Next gate to inspect one gate at a time. Play gates advances automatically. The readout shows the selected gate’s inputs and output.',
      '在画布下方点击“下一门”可逐门查看输入和输出，点击“播放”可自动依次查看。');
  if(builder&&/reset.*(?:view|zoom)|重置.*(?:缩放|视图)/.test(q))
    return say('In 2D, click the zoom percentage between − and + to return to 100%. In 3D, use Reset view to restore the camera.',
      '在 2D 视图中点击减号与加号之间的缩放百分比可恢复到 100%。在 3D 视图中点击“重置视图”可恢复初始视角。');
  if(/(?:replay|recheck).*passport|电路护照.*(?:重放|重新检查|导入)/.test(q))
    return say('Open Circuit passport, select Replay JSON and choose the file from Export passport. Use the passport JSON rather than the text report.',
      '打开电路护照，点击“重放 JSON”，选择之前通过“导出护照”保存的 JSON 文件。文本报告不能用于重放。');
  if(/circuit doctor|电路诊断/.test(q))
    return say('Circuit Doctor in Circuit passport shows the first mismatching input combination and the expected and actual outputs. It also flags unused gates.',
      '电路护照中的“电路诊断”会列出首次不匹配的输入组合、预期输出和实际输出，也会标出未使用的门。');
  if(/(?:download|export).*report|下载.*报告/.test(q)&&(builder||/passport|circuit|电路/.test(q)))
    return say('Choose Check passport in Builder, then Download report to save the verification results as text.',
      '在构建器中选择“检查护照”，再点击“下载报告”，即可将验证结果保存为文本文件。');
  if(/counter|计数器/.test(q)&&/template|tick clock|模板|时钟步进/.test(q))
    return say('In Templates, choose Tick clock on the 2-bit counter to step through 00, 01, 10 and 11. Reset returns it to 00.',
      '在模板的“2 位计数器”中点击“时钟步进”，状态依次从 00 变为 01、10、11，再回到 00。点击“重置”即可回到 00。');
  if(builder&&/add.*gate|添加.*门/.test(q))
    return say('Click + NAND on the Builder toolbar. Select the new gate and choose its two inputs using IN 1 and IN 2.',
      '在构建器工具栏点击“+ NAND”，选中新门，再用 IN 1 和 IN 2 选择它的两个输入。');
  if(product&&/\b(?:analog|analogue|spice|transistor|capacitor|resistor)\b|模拟电路|晶体管|电容|电阻/.test(q))
    return say('TapeMind Builder simulates digital logic using NAND gates. It can check a truth table, but it cannot simulate analog voltages, currents or component waveforms. Studio can explain components and calculate simple resistor networks.',
      'TapeMind 构建器用与非门模拟数字逻辑，可验证真值表，无法仿真模拟电压、电流或元件波形。电路工作室可解释元件原理并计算简单的电阻网络。');
  if(product&&/\b(?:free|pay|cost|tokens?|api key|ai replies|privacy|offline|sign in|login)\b|免费|付费|费用|令牌|密钥|隐私|登录|离线/.test(q))
    return say('Circuit Studio requires no sign-in, API key or model download. Built-in guides and supported calculations run in your browser without a daily limit. Other questions can go to a server with traffic limits. Keep secrets out of the prompt.',
      '电路工作室无需登录、API 密钥或下载模型。内置指南和支持的计算在浏览器中运行，不限每日次数。其他问题可能发送到有流量限制的服务器，请勿输入敏感信息。');
  if(/\b(?:language|languages|english|chinese|bengali|bangla)\b|语言|中文|英文|孟加拉语/.test(q)&&
     (product||/\b(?:change|switch|select|default|settings)\b|切换|设置|更改|^(?:language|语言)$/.test(q))&&
     !/programming|coding|language model|编程|语言模型/.test(q))
    return say('Open Settings and choose Default language, or use the language menu at the top. English, 中文 and বাংলা are available. This browser remembers your choice. Some tools still use English.',
      '在设置中选择“默认语言”，或使用页面顶部的语言菜单。可选英语、中文和孟加拉语。浏览器会记住你的选择，部分工具仍显示英文。');
  if(/\b(?:dark mode|light mode|theme|appearance|settings)\b|深色模式|浅色模式|主题|外观|^设置$/.test(q))
    return say('In Settings, choose Light, Dark or System under Appearance. The theme button at the top switches between light and dark.',
      '打开设置，在“外观”中选择浅色、深色或跟随系统。顶部的主题按钮也可以切换浅色和深色。');
  if(/(?:export|import|transfer|move).*(?:circuit|design|json)|(?:导入|导出|迁移).*(?:电路|设计|json)|电路.*(?:导入|导出|迁移)/.test(q)&&!/passport|护照/.test(q))
    return say('In Builder, choose Export JSON and transfer the file to the other device. There, open Builder and select Import JSON. Save the current draft as a version first if you need it.',
      '在原设备的构建器中点击“导出 JSON”，将文件传到另一台设备。在新设备的构建器中选择“导入 JSON”。如果需要保留当前草稿，请先保存版本。');
  if(/\b(?:autosave|drafts?|my projects|named versions?|saved versions?)\b|自动保存|草稿|我的项目|保存版本/.test(q)||
     (/\b(?:save|saving|restore|reopen|export|import|download)\b|保存|恢复|导出|导入/.test(q)&&
      (product||/\b(?:circuit|project|design|work|progress|builder|json)\b|电路|项目|设计|进度|构建器/.test(q)))||
     /^(?:how (?:do|can) i save|怎么保存|如何保存)$/.test(q))
    return say('Builder autosaves one draft in this browser. Before switching designs, choose Save version…, enter a project name and select Save builder version. Reopen it in My projects. Use Export JSON and Import JSON to move the circuit between devices.',
      '构建器会在当前浏览器中自动保存一份草稿。切换电路前，点击“保存版本…”，输入项目名并选择“保存构建版本”。在“我的项目”中重新打开。跨设备时可导出并导入 JSON。');
  if(/\bcircuit passport\b|\b(?:verify|test|check) (?:my |a |the )?(?:circuit|design)\b|电路护照|(?:验证|测试|检查)(?:我的)?电路/.test(q)||
     (product&&/\b(?:verify|verification|truth table)\b|验证|真值表/.test(q)))
    return say('In Builder, select Check passport. Circuit passport compares every input combination with the selected rule, shows mismatches and lets you download a report. The result applies to that rule and circuit.',
      '在构建器中点击“检查护照”。电路护照会将每种输入组合的输出与所选规则逐一比较，显示不匹配的情况，并可下载报告。结果只针对该电路和规则。');
  if(/\btemplates?\b|模板/.test(q)&&(product||/^(?:templates|模板)$|\b(?:find|use|open|try|available|circuit)\b|在哪|使用|打开|电路/.test(q)))
    return say('Choose Use a template on the dashboard. Try XOR, AND or OR by switching the inputs. Choose Open in Builder to edit the wiring, or Simulate to try the circuit as an app.',
      '在首页选择“使用模板”。切换输入即可试用异或门、与门或或门。选择“在构建器中打开”可修改接线，选择“模拟”可体验电路应用。');
  if(/\b(?:ai )?copilot\b|智能助手/.test(q))
    return say('Open AI Copilot to analyze the current Builder circuit or test a target truth table. Review the proposed circuit before using Replace Builder circuit. On-device AI is optional.',
      '打开智能助手，可以分析构建器中的电路或测试目标真值表。先检查建议的电路，再决定是否替换当前设计。本地 AI 是可选功能。');
  if((product||/\bbuilder\b|构建器|\b(?:zoom|rotate|wire|connect)\b.*\b(?:gates?|pins?|circuit)\b|全屏|接线/.test(q))&&
     /\b(?:wire|wiring|pins?|zoom|rotate|2d|3d|full ?screen|connect)\b|接线|连接|全屏|缩放|旋转|二维|三维/.test(q))
    return say('In Builder, choose 2D to drag gates. Tap an output pin, then an input on a later gate to connect them. Switch to 3D and drag to rotate the board. Use the fullscreen button for more space and Esc to exit.',
      '在构建器中选择 2D 即可拖动门。先点输出端，再点后续门的输入端完成接线。切换到 3D 后拖动可旋转电路板。点击全屏按钮可扩大工作区，按 Esc 退出。');
  if(/\b(?:get started(?: with tapemind)?$|start building|open builder|use (?:the )?builder|build (?:my first|a|my) (?:digital |logic )?circuit)\b|^builder$|^构建器$|如何(?:开始|搭建电路|构建电路)|怎么(?:开始|搭建电路|构建电路)/.test(q)||
     (product&&/\b(?:use|start|begin|build a circuit)\b|使用|入门|开始/.test(q)))
    return say('Open Builder and load XOR. Switch A on and B off to see OUT = 1. Turn both on to see OUT = 0. To edit the design, select + NAND and choose the new gate’s two inputs.',
      '打开构建器并载入 XOR。打开 A、关闭 B，输出为 1。再打开 B，输出变为 0。要修改电路，点击“+ NAND”并选择新门的两个输入。');
  if((product&&/\b(?:what|features?|capabilities|purpose|overview|help|explain|introduce|describe|about|does|can|how)\b|什么|介绍|功能|用途|能做|干嘛|干什么|帮助/.test(q))||
     /^(?:tapemind|circuit studio|website|help|features|what features are available|what can you do|what can i do here|功能|帮助)$/.test(q))
    return say('TapeMind is a browser-based studio for building and testing digital logic circuits. Wire NAND gates in 2D, inspect signals in 3D, and check every input combination in Circuit passport. Try an XOR template, save a version in My projects or turn the circuit into a small app.',
      'TapeMind 是一个在浏览器中搭建和测试数字逻辑电路的工作室。你可以在 2D 视图连接与非门，在 3D 视图查看信号，用电路护照检查所有输入组合。可以从异或门模板开始，在“我的项目”中保存版本，或将电路制作成小应用。');
  return null;
}
