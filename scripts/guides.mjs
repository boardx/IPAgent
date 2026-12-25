// Run node scripts/guides.mjs after editing. Each row binds an engineering
// question to three stable TOPS IDs and a numerical check, independent of order.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {compute,parameterKind} from '../public/guides/compute.js';
const base='https://ipagent.boardx.workers.dev';
const root=fileURLToPath(new URL('../',import.meta.url));
const catalog=JSON.parse(await readFile(resolve(root,'public/catalog.json'),'utf8'));
const byID=new Map(catalog.rows.map(item=>[item.id,item]));
const series=[
['Operations','运营管理'],['Manufacturing','生产制造'],['Design','工程设计'],['Measurement','测量评估'],['Materials','材料选型']
];
export const guides=[];
function add(slug,section,ids,keywords,art,title,role,context,check,fields,metric,equation,expected) {
  const rows=ids.split(' ').map((id,i)=>{
    const row=byID.get(id);
    assert.ok(row?.title && (row.title+' '+row.summary).toLowerCase().includes(keywords[i]),slug+' '+id);
    return row;
  });
  assert.equal(new Set(rows).size,3);
  assert.equal(rows.length,3);
  const values=fields.map((f,i)=>{
    assert.equal(f[3],parameterKind(slug,i),slug+' parameter kind');
    return f[2];
  });
  const answer=compute(slug,values);
  assert.ok(answer!==null&&Math.abs(answer-expected)<1e-6,slug+' '+answer);
  guides.push({slug,section,rows,art,title,role,context,check,fields,metric,equation,expected});
}
// Input kinds: p positive, n nonnegative, i integer, z integer including zero, % percentage.
add('rfid-audit',0,'MSC-TOPS-124 MSC-TOPS-36 MSC-TOPS-111',['proximity','fill level','multiplex'],'sensor',
['How much manual work follows an RFID scan?','RFID 扫描后还要花多少时间人工盘点？'],['Warehouse lead','仓库主管'],
['NASA describes proximity tags, a container that senses fill level and a distributed antenna system. A bin reading may tell you how full it is while leaving individual tools unaccounted for.','NASA 目录分别介绍邻近标签、感知装量的容器和分布式天线。知道料箱还有多满，仍可能无法确认具体哪件工具在箱内。'],
['Use a known manifest. Count each correct ID once, separate unexpected reads and time the manual search for every missing tool. Check the busiest shelf before adding readers.','按已知清单逐件核对，正确编号去重，串读另计。记录每件漏读工具的查找用时，优先复核最拥挤的货架再决定是否增设读写器。'],
[['Expected IDs','应有编号数',200,'i'],['Correct IDs','正确编号数',184,'z'],['Minutes per miss','每件查找分钟数',3,'n']],
['Manual search','人工查找','min'], '(A − B) × C',48);
add('print-intervention',1,'MFS-TOPS-70 LAR-TOPS-406 LAR-TOPS-265',['visual cameras','powder-bed','transient temperature'],'materials',
['When is a print defect caught early enough?','打印缺陷能提前多久发现？'],['Print shop owner','打印服务商'],
['NASA lists camera-based dimensional checks, a powder-bed defect prediction method and transient thermal imaging. A final defect map can arrive too late to free a machine.','NASA 收录了相机尺寸检测、粉末床缺陷预测和瞬态热成像。等到成品缺陷图生成时，机器工时可能早已用完。'],
['Replay failed jobs against their final inspections. Use the first actionable alarm for each confirmed failure. Subtract time spent on false stops before pricing a trial.','根据终检结果回放失败工单，每次只计首次足以行动的告警。用算出的工时上限减去误停损失后再给试点估价。'],
[['Planned hours per build','计划工时／件',12,'p'],['Decision at hour','可决策时点（小时）',7.5,'n'],['Confirmed failed jobs','确认失败件数',4,'z']],
['Machine time potentially freed','最多可节省机时','h'],'(A − B) × C',18);
add('cure-window',1,'LAR-TOPS-327 LAR-TOPS-271 LAR-TOPS-357',['contact scanner','guided wave','co-bond'],'materials',
['Will cure monitoring capture a short transition?','固化监测会错过短暂变化吗？'],['Composite process engineer','复合材料工艺工程师'],
['One NASA approach scans for defects during cure. A second reports a guided-wave change near vitrification. AERoBOND concerns how structures are made. A transition in a waveform alone cannot locate a void.','NASA 一种方法在固化时扫描缺陷，另一项记录了玻璃化附近的导波变化。AERoBOND 关注结构制造。仅凭波形变化无法定位孔隙。'],
['Include both endpoints. Compare the largest actual timestamp gap with the shortest event of interest. Pair the waveform with an independent inspection of the same laminate.','等间距取样并计入起止两点。比较实际最大采样间隔与最短关注事件的时长，用同块层板的独立检测结果复核波形。'],
[['Window in minutes','窗口时长（分钟）',10,'p'],['Samples including endpoints','含端点的样本数',31,'i']],
['Uniform sample interval','等间距采样间隔','s'],'60 × A ÷ (B − 1)',20);
add('vibration-drift',2,'LAR-TOPS-290 LAR-TOPS-189 MFS-TOPS-135',['self-tuning','fixed frequency','liquid column'],'robotics',
['Does a compact damper cover the moving peak?','紧凑阻尼器能覆盖漂移的峰值吗？'],['Machinery designer','机械设计师'],
['NASA lists self-tuning and fixed-frequency compact dampers. A liquid column concept for floating platforms illustrates how geometry can constrain tuning. The installation envelopes differ.','NASA 介绍自调谐和定频紧凑阻尼器。浮式平台的液柱阻尼方案展示了几何约束对调谐的影响，三者安装空间各异。'],
['Record loaded and unloaded spectra at the same mount. Compare both peaks with the measured attenuation band. A relative shift alone says little about vibration amplitude.','在同一安装点记录空载与有载频谱，将两处峰值与实测衰减频带比较。相对频移本身无法说明振幅高低。'],
[['Baseline peak in Hz','基准峰值频率（Hz）',50,'p'],['Loaded peak in Hz','有载峰值频率（Hz）',54,'p']],
['Absolute frequency shift','频率偏移幅度','%'],'100 × |B − A| ÷ A',8);
add('folded-boom',2,'LAR-TOPS-341 LAR-TOPS-328 LAR-TOPS-372',['rolled','drum','origami'],'materials',
['How much reach fits in a packed module?','一个收纳模块能容纳多长的伸展臂？'],['Portable equipment founder','便携设备创业者'],
['COROTUB flattens and rolls. Bi-CTM stores a closed-section boom on a drum. The third NASA entry uses folded composites. A drum diameter and a folded stack need the same packaging reference.','COROTUB 可压平卷起，Bi-CTM 将闭口截面伸展臂卷上滚筒，第三项采用折叠复合材料。比较卷筒与折叠堆栈时要统一收纳尺寸口径。'],
['Use the largest packed dimension and include the housing. Measure deployed deflection under the same test load. Exclude any concept that meets the packing target only by giving up stiffness.','取收纳后的最大外形尺寸并计入外壳。用相同试验载荷测量展开挠度，排除仅靠牺牲刚度达到收纳目标的方案。'],
[['Reach in mm','展开长度（mm）',1800,'p'],['Packed core in mm','收纳主体（mm）',120,'p'],['Housing allowance in mm','外壳余量（mm）',30,'n']],
['Reach per unit of packed length','展开与收纳长度比','×'],'A ÷ (B + C)',12);
add('board-cooling',2,'MFS-TOPS-134 GSC-TOPS-40 LAR-TOPS-175',['pcb','louvers','polymeric'],'sensor',
['What thermal resistance can the board afford?','电路板的热阻预算是多少？'],['Electronics designer','电子产品设计师'],
['A NASA thermal switch changes the board heat path. Louvers regulate external dissipation. A conductive polymer changes the material in the path. Each acts on a different part of the assembly.','NASA 的热开关改变板级传热路径，百叶窗调节外部散热，导热聚合物改变路径中的材料。三种方案分别作用于组件的不同环节。'],
['Use a steady heat load and the temperature rise above the chosen sink. Measure the assembled path including contacts. Recheck startup separately because this ratio excludes transients.','选取稳定热负荷和相对指定散热端的温升。实测整条路径并计入接触界面。该比值未包含瞬态，启动阶段需另行评估。'],
[['Allowed rise in K','允许温升（K）',24,'p'],['Heat load in watts','热负荷（W）',8,'p']],
['Total steady-state resistance budget','稳态总热阻预算','K/W'],'A ÷ B',3);
add('glare-detail',3,'LAR-TOPS-347 LAR-TOPS-398 MFS-TOPS-133',['reflection','mtf','camera assembly'],'sensor',
['Will a scratch survive glare and sampling?','眩光下图像能分辨划痕吗？'],['Machine vision integrator','机器视觉集成商'],
['NASA describes illumination to reduce window reflections, a target for measuring image transfer and a camera assembly for difficult handling conditions. Geometry alone gives a sampling estimate.','NASA 收录了减少窗口反射的照明方案、测量成像传递特性的靶标和适应操作限制的相机组件。几何关系只能估算采样情况。'],
['Place a marked coupon at the center and edges. Count misses at multiple lighting angles. Even a mark spanning several pixels can disappear when glare washes out contrast.','将带已知划痕的试片分别置于中央和边缘，在不同照明角度统计漏检。眩光冲淡对比度时，跨越多个像素的划痕也可能消失。'],
[['Horizontal pixels','横向像素数',2400,'i'],['Field width in mm','视场宽度（mm）',120,'p'],['Scratch width in mm','划痕宽度（mm）',0.15,'p']],
['Nominal pixels across scratch','划痕名义像素宽度','px'],'A × C ÷ B',3);
add('aerogel-wrap',4,'LEW-TOPS-133 LEW-TOPS-20 LEW-TOPS-141',['foldable','cross-linked','insulation'],'materials',
['How much does a wrapped insulator really weigh?','包覆隔热层实际有多重？'],['Industrial buyer','工业采购员'],
['NASA describes foldable polyimide aerogels, cross-linked porous materials and reinforced insulation. Material density alone leaves thickness, overlap and facing weight unresolved.','NASA 介绍可折叠聚酰亚胺气凝胶、交联多孔材料及增强隔热层。仅看密度仍缺厚度、搭接和覆面重量。'],
['Weigh a finished square meter including the facing. Add overlap as a share of net area. Compare wrapped samples at the same compression and thermal target before requesting a volume quote.','称量含覆面的成品平方米质量，按净面积比例增加搭接。按相同压缩量和隔热目标比较包覆样件，再询问批量报价。'],
[['Net area in m²','净面积（m²）',12,'p'],['Mass in g/m²','单位面积质量（g/m²）',300,'p'],['Additional area in %','额外面积（%）',10,'%']],
['Installed wrap mass','包覆层安装质量','kg'],'A × B × (1 + C ÷ 100) ÷ 1,000',3.96);
add('solar-yield',1,'LEW-TOPS-143 LEW-TOPS-50 MFS-TOPS-105',['i-v','selenium','robotic'],'materials',
['What does one accepted solar unit cost?','一件合格光伏组件的成本是多少？'],['Solar pilot manager','光伏中试经理'],
['NASA entries span current–voltage monitoring, wafer bonding with selenium and robotic thin-film assembly. They cover different manufacturing stages, and compatibility needs evidence.','NASA 条目涉及电流电压曲线监测、用硒键合晶片和薄膜光伏自动装配。三者处在不同制造环节，兼容性仍需验证。'],
['Define one test threshold and keep the unit of production fixed. Include failed units in spending. List scrap recovery and rework separately before comparing two lots.','统一检测门槛和生产计量单位，将不合格件计入支出。比较批次前单列废料回收和返工成本。'],
[['Started units','投入件数',100,'i'],['Accepted units','合格件数',80,'i'],['USD per start','投入单件成本（美元）',12,'p']],
['Direct spend per accepted unit','每件合格品直接支出','USD'],'A × C ÷ B',15);
add('fiber-storage',3,'DRC-TOPS-26 DRC-TOPS-37 LAR-TOPS-79',['spatial resolution','foss','fiber bragg'],'sensor',
['Will a fiber sensing trial fit the recorder?','光纤传感试验会装满记录仪吗？'],['Test lab manager','试验室负责人'],
['NASA describes adaptive spatial resolution, a broad fiber sensing portfolio and multi-core shape reconstruction. Saving one value at each retained point gives a first estimate of data volume.','NASA 介绍可变空间分辨率、光纤感知平台和多芯形状重建。先假定每个保留测点只存一个数值，估算最基本的数据量。'],
['Assume four bytes per value and decimal GB. Compare a complete one-minute file with this estimate. Add timestamps, extra channels and backup copies before ordering storage.','假定每个数值占四字节，GB 采用十进制。采集一分钟完整文件核对估算，采购存储前另计时间戳、附加通道与备份。'],
[['Retained points','保留测点数',1000,'i'],['Samples per point per second','每点每秒采样数',50,'p'],['Recording hours','记录小时数',2,'p']],
['Raw single-channel data','单通道原始数据','GB'],'A × B × C × 3,600 × 4 ÷ 10⁹',1.44);
add('dust-recovery',3,'MSC-TOPS-143 KSC-TOPS-99 GSC-TOPS-262',['dust accumulation','electrodynamic','optics'],'sensor',
['How much optical signal comes back after cleaning?','清洁后光学信号能恢复多少？'],['Optical instrument maker','光学仪器制造商'],
['NASA lists a dust accumulation sensor, an active dust shield and a transparent coating for optics. Measuring deposits and recovering signal are separate questions.','NASA 收录积尘传感器、主动除尘屏和光学透明涂层。沉积物测量与信号恢复需要分开评估。'],
['Keep illumination and exposure fixed. Require the clean reading to exceed the dusty one. Investigate drift or a changed baseline if recovery exceeds 100% or falls below zero.','固定光照和曝光，洁净读数须高于积尘读数。若恢复超过 100% 或低于零，先排查仪器漂移或基线变化。'],
[['Clean signal','洁净信号',100,'p'],['Dusty signal','积尘信号',60,'n'],['Signal after cleaning','清洁后信号',90,'n']],
['Lost signal recovered','损失信号恢复比例','%'],'100 × (C − B) ÷ (A − B)',75);
add('printed-humidity',3,'MFS-TOPS-117 MFS-TOPS-132 MSC-TOPS-92',['printed','humidity','embroidery'],'sensor',
['Does a printed humidity sensor remember its last reading?','印刷湿度传感器有多大回滞？'],['Wearable prototype team','可穿戴原型团队'],
['NASA describes a flexible sensor test platform, humidity-sensitive inks and embroidered fabric circuits. The circuit concept leaves ink adhesion and measurement repeatability open.','NASA 介绍柔性传感测试平台、湿敏油墨与织物刺绣电路。电路方案本身无法证明油墨附着力和测量重复性。'],
['Read the same reference humidity from both directions at constant temperature. Normalize the difference by full-scale output span. Repeat after flexing the same sample.','保持温度一致，从升湿和降湿两个方向到达同一参考湿度。用输出满量程跨度归一化差值，弯折后再测同一试样。'],
[['Output on rise in mV','升湿输出（mV）',610,'n'],['Output on fall in mV','降湿输出（mV）',590,'n'],['Full span in mV','满量程跨度（mV）',800,'p']],
['Hysteresis at one test point','单点回滞占量程','%'],'100 × |A − B| ÷ C',2.5);
add('field-kits',0,'GSC-TOPS-394 LEW-TOPS-19 GSC-TOPS-386',['stella','particle','atmospheric'],'sensor',
['How many sensor kits does a field class need?','野外观测课需要几套传感器？'],['Science instructor','科学课程教师'],
['STELLA combines interchangeable sensors with a logger. NASA also catalogs an aerosol scattering instrument and a line climber for atmospheric data. These offer three distinct teaching examples.','STELLA 将可换传感器接入记录仪。NASA 还收录气溶胶散射仪和大气数据采集爬线装置，可分别作为三种教学案例。'],
['Count only complete rotations including reset time. Assign each group one slot with one shared kit. If all groups must measure simultaneously, set the number of rotations to one.','一轮必须包含设备复位时间。假设每组需独占一套设备使用一轮。如需所有小组同步测量，将轮数设为一。'],
[['Student groups','学生小组数',17,'i'],['Complete rotations','可用轮数',4,'i'],['Spare kits','备用套数',1,'z']],
['Kits to reserve','需预留套数','kits'],'⌈A ÷ B⌉ + C',6);
add('coating-control',4,'GSC-TOPS-19 GSC-TOPS-28 KSC-TOPS-105',['hydrophobic','outgassing','radiators'],'materials',
['Which contamination did the coating reduce?','涂层减少的是哪一类污染？'],['Materials licensing analyst','材料许可分析师'],
['NASA lists a hydrophobic Lotus coating, a molecular adsorber for outgassing and a dust-repelling radiator coating. Particle mass alone cannot rank a vapor adsorber.','NASA 列出疏水莲叶涂层、用于释气问题的分子吸附层及散热器防尘涂层。颗粒质量无法单独衡量蒸气吸附效果。'],
['Compare deposits on equally sized bare and coated coupons after the same exposure. Use net mass changes. A negative result means the treated coupon collected more material.','相同暴露条件下，比较等面积裸片和涂层试片的净增重。负值说明处理后的试片积聚了更多物质。'],
[['Bare deposit in mg','裸片沉积（mg）',8,'n'],['Coated deposit in mg','涂层沉积（mg）',3,'n'],['Area per coupon in cm²','每片面积（cm²）',25,'p']],
['Deposit reduction per area','单位面积沉积减少量','mg/cm²'],'(A − B) ÷ C',0.2);
add('lidar-overlap',3,'GSC-TOPS-352 GSC-TOPS-382 LAR-TOPS-168',['rover','swath','sequence'],'robotics',
['How many mapping strips cover the test floor?','试验场地需要几条扫描带？'],['Mapping product manager','测绘产品经理'],
['NASA describes rover sensing, a shorter linear detector array and reconstruction across flash lidar frames. Usable strip width must be measured at the trial distance.','NASA 介绍巡视器感知、短线阵探测器与闪光激光雷达多帧重建。有效条带宽度应在试验距离下实测。'],
['Credit the first strip at full width. Every additional parallel strip contributes only its non-overlapping share. Inspect the seams for missing returns before reducing overlap.','首条按全宽计，之后每条平行扫描带仅增加未重叠部分。降低重叠率前先检查接缝是否缺失回波。'],
[['Floor width in m','场地宽度（m）',10,'p'],['Usable strip in m','有效带宽（m）',3,'p'],['Overlap below 100%','重叠率（低于 100%）',25,'%']],
['Parallel strips required','所需平行扫描带数','strips'],'1 + ⌈max(0, A − B) ÷ [B × (1 − C ÷ 100)]⌉',5);
add('assembly-time',0,'LAR-TOPS-345 TOP2-321 LAR-TOPS-359',['scheduling','lattice','modular'],'robotics',
['Can a second robot shorten an assembly run?','增加一台机器人能缩短装配时间吗？'],['Automation consultant','自动化顾问'],
['NASA describes agents that schedule assembly, robots for reconfigurable lattice structures and a modular approach to truss geometry. Shared access can prevent parallel work.','NASA 介绍调度装配任务的机器人、可重构格构的机器人装配方案以及桁架模块化方法。工位共享可能限制并行作业。'],
['Model identical independent tasks. Compare one and two robots, then add measured handoffs and waits. If coordination takes longer than the theoretical saving, revisit the sequence first.','先假设任务等长且互相独立。比较一台和两台的用时，再加上实测交接和等待时间。若协调成本超过理论节省时间，优先调整工序。'],
[['Identical tasks','相同任务数',21,'i'],['Available robots','可用机器人',2,'i'],['Minutes per task','每项分钟数',4,'p']],
['Ideal elapsed time','理想用时','min'],'⌈A ÷ B⌉ × C',44);
add('sound-pressure',4,'LEW-TOPS-194 LEW-TOPS-109 LAR-TOPS-314',['melamine','tube filters','variable-depth'],'materials',
['How much quieter is the lined enclosure?','加装衬层后机箱声压降低多少？'],['Acoustic prototyping lab','声学原型实验室'],
['NASA catalogs aerogel foam composites, stacked tube filters and a variable-depth liner. Reported properties come from different settings, so put each material in the same fixture.','NASA 收录气凝胶泡沫复合材料、堆叠管式滤声器和变深度衬层。各项材料的报告条件不同，应使用同一夹具比较。'],
['Use linear RMS pressure in pascals for one frequency band. Keep microphone position and source level fixed. A negative result means the measured band became louder.','采用同一频带的线性均方根声压，单位为帕。固定传声器位置和声源强度。负值说明实测频带的声压升高。'],
[['Bare RMS in Pa','无衬层声压（Pa）',0.2,'p'],['Lined RMS in Pa','有衬层声压（Pa）',0.1,'p']],
['Measured level reduction','测点声压级降幅','dB'],'20 × log₁₀(A ÷ B)',6.020599913);
add('joint-clearance',2,'MSC-TOPS-152 LAR-TOPS-401 TOP2-310',['pin-lock','single-action','misalignment'],'robotics',
['Is there enough alignment margin for a fixture?','夹具还剩多少对准余量？'],['Tooling engineer','工装工程师'],
['NASA describes adjustable preload in a retaining ring, a joint with a single locking action and a fastener designed to tolerate misalignment. These features address different operations.','NASA 介绍可调预紧的挡圈、单动作锁止接头和具有错位容差的紧固件，对应不同装配环节。'],
['Use maximum absolute errors on one axis with both errors in the same direction. A negative budget calls for a new fixture study. Check angular offsets independently.','取同一轴向最大绝对误差，假设两项同向叠加。余量为负时应重新评估夹具。角度误差另行检查。'],
[['Allowed offset in mm','允许偏移（mm）',1.2,'p'],['Fixture error in mm','夹具误差（mm）',0.5,'n'],['Part error in mm','零件误差（mm）',0.4,'n']],
['Worst-case alignment margin','最不利对准余量','mm'],'A − B − C',0.3);
add('feedstock-return',4,'LAR-TOPS-337 MFS-TOPS-41 LAR-TOPS-368',['recyclable','overhang','process metrics'],'materials',
['How much fresh feedstock does a repeat batch need?','再做一批还需多少新原料？'],['Circular manufacturing investor','循环制造投资人'],
['NASA describes recyclable feedstocks, contact-free support for overhangs and process metrics. Their relevance differs by printing process. Material recovery and eligibility for reuse need separate records.','NASA 介绍可回收原料、悬垂结构的非接触支撑与工艺指标。各自适用的打印工艺不同，回收量和合格回用量需分开记录。'],
['Assume equal batch sizes and no other stock. Track the fraction recovered from the prior batch, then the fraction of that material accepted for reuse. Verify limits on recycled content separately.','假定两批规模相等且无其他库存。先看上批投入量中回收的比例，再看回收物中的回用合格率。另查再生料掺量限制。'],
[['Batch mass in kg','批次质量（kg）',80,'p'],['Prior batch recovered in %','上批回收率（%）',75,'%'],['Recovered stock accepted in %','回收料合格率（%）',80,'%']],
['Fresh material required','所需新料','kg'],'A × (1 − B × C ÷ 10,000)',32);
add('alert-review',0,'SSC-TOPS-1 TOP2-175 TOP2-306',['accelerometers','nominal','deviation'],'sensor',
['Can a small team keep up with sensor alerts?','小团队能处理完传感器告警吗？'],['Maintenance software founder','运维软件创业者'],
['NASA lists a check for installed accelerometers, a system that learns normal patterns and a tool for interpreting deviation scores. Equipment trouble and a faulty sensor may generate similar tickets.','NASA 介绍在位加速度计检测、正常模式学习系统及偏离分数解释工具。设备异常与传感器故障可能产生相似工单。'],
['Count duplicate alerts only after linking them to the same incident. Compare the remaining review hours with staffed hours. Audit a sample of merged cases for unrelated faults.','仅将确认来自同一事件的告警算作重复项。比较剩余审核工时与排班工时，抽查合并工单中是否混入无关故障。'],
[['Alerts per shift','每班告警数',96,'i'],['Confirmed duplicates','确认重复数',36,'z'],['Minutes per unique case','单个事件处理分钟',4,'p']],
['Review hours per shift','每班审核工时','h'],'(A − B) × C ÷ 60',4);

const locales=['en','zh'];
const hub=l=>l?'/guides/zh/':'/guides/';
const path=(g,l)=>hub(l)+(g?g.slug+'/':'');
export const guidePaths=locales.flatMap((_,l)=>[hub(l),...guides.map(g=>path(g,l))]);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const link=(g,l)=>base+path(g,l);
const feed=l=>hub(l)+'feed.xml';
const unit=(g,l)=>l?({strips:'条',kits:'套',min:'分钟',h:'小时',px:'像素',USD:'美元'})[g.metric[2]]||g.metric[2]:g.metric[2];
const phrases=(l)=> (a,b)=>l?b:a;
const serial=g=>String(guides.indexOf(g)+1).padStart(2,'0');
const summary=(g,l)=>g?g.context[l]:phrases(l)(
  'Find a decision you face, change the example numbers and check three related NASA records. No sign-up required.',
  '从具体决策出发，修改算例参数，再核对三条 NASA 技术原文。无需注册。');
const heading=(g,l)=>g?g.title[l]:phrases(l)('Engineering field guides','工程决策手册');
function rss(l) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>IPAgent · ${heading(null,l)}</title><link>${link(null,l)}</link>
<atom:link href="${base+feed(l)}" rel="self" type="application/rss+xml"/>
<description>${esc(summary(null,l))}</description><language>${locales[l]}</language>
${guides.map(g=>`<item><title>${esc(g.title[l])}</title><link>${link(g,l)}</link><guid>${link(g,l)}</guid><description>${esc(g.context[l])}</description><category>${series[g.section][l]}</category></item>`).join('\n')}
</channel></rss>\n`;
}
function page(g,l) {
  const t=phrases(l);
  const lang=locales[l];
  const alt=1-l;
  const title=heading(g,l);
  return `<!doctype html>
<html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${esc(title)} | IPAgent</title>
<meta name="description" content="${esc(summary(g,l))}">
<link rel="canonical" href="${link(g,l)}">
<link rel="alternate" hreflang="en" href="${link(g,0)}"><link rel="alternate" hreflang="zh" href="${link(g,1)}">
<link rel="alternate" type="application/rss+xml" title="IPAgent" href="${feed(l)}">
<link rel="icon" href="/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/guides/style.css"><script type="module" src="/guides/reader.js"></script></head>
<body><header><nav>
<a class="brand" href="/?lang=${lang}"><img src="/mark.svg" width="28" height="28" alt="">IPAgent <small>by BoardX</small></a>
<a href="${g?hub(l):'/workbook/?lang='+lang}">${g?t('All guides','全部手册'):t('Workbook','工作表')}</a>
<a href="/plans/?lang=${lang}">${t('Plans','价格')}</a>
<a id="alternate" href="${path(g,alt)}" lang="${locales[alt]}" hreflang="${locales[alt]}">${t('中文','English')}</a></nav></header>
<main>${g?detail(g,l):index(l)}</main>
<footer><div>${t('Independent analysis by BoardX. TOPS IDs identify technology listings. Licensing and patent status require separate review.','BoardX 独立分析。TOPS 编号对应技术目录条目，许可与专利状态需另行核实。')}</div>
<a href="${feed(l)}">RSS</a></footer></body></html>\n`;
}
function index(l) {
  const t=phrases(l);
  return `<section class="intro"><div><div class="kicker">IPAgent &nbsp;/&nbsp; ${t('20 free calculators','20 个免费计算器')}</div>
<h1>${heading(null,l)}</h1><p>${summary(null,l)}</p></div>
<img src="/art/robotics.svg" width="160" height="130" alt=""></section>
<div id="filters" hidden><label class="search"><span>${t('Search by role, technology or TOPS ID','按角色、技术或 TOPS 编号搜索')}</span>
<input id="query" type="search" autocomplete="off" placeholder="${t('Try RFID, buyer or sensor','试搜 RFID、采购或传感器')}"></label>
<div class="chips"><button type="button" data-filter="" aria-pressed="true">${t('All','全部')}</button>
${series.map((s,i)=>`<button type="button" data-filter="${i}" aria-pressed="false">${s[l]}</button>`).join('')}
</div><div id="hits" role="status"></div></div>
<div id="entries">${guides.map(g=>`<a class="entry" href="${path(g,l)}" data-group="${g.section}" data-tags="${esc([...g.title,...g.role,...g.context,...series[g.section],...g.rows.map(r=>r.title+' '+r.id)].join(' '))}">
<span class="kicker">${serial(g)} &nbsp; / &nbsp; ${series[g.section][l]}</span>
<h2>${esc(g.title[l])}</h2><small>${esc(g.role[l])}</small>
<span class="from">${esc(g.metric[l])} &nbsp; →</span></a>`).join('\n')}</div>
<button id="clear" type="button" hidden>${t('Clear all filters','清除所有筛选')}</button>`;
}
function detail(g,l) {
  const t=phrases(l);
  const ids=g.rows.map(r=>r.id).join(',');
  const next=guides.filter(x=>x.section===g.section&&x!==g);
  const more=next.find(x=>guides.indexOf(x)>guides.indexOf(g))||next[0];
  return `<section class="intro">
<div><div class="kicker">${serial(g)} &nbsp; / &nbsp; ${series[g.section][l]} &nbsp; / &nbsp; ${esc(g.role[l])}</div>
<h1>${esc(g.title[l])}</h1><p>${esc(g.context[l])}</p></div><img src="/art/${g.art}.svg" alt="" width="150" height="120"></section>
<div class="frame"><article>
<div class="toolbar"><h2>${t('Try your numbers','代入你的数据')}</h2><button type="button" id="reset" hidden>${t('Reset example','恢复示例')}</button></div>
<p class="fine">${t('The inputs are hypothetical. They stay in this tab and do not describe NASA performance.','输入值为假设示例，仅在当前页面计算，不代表 NASA 技术实测性能。')}</p>
<div id="numbers" data-rule="${g.slug}">${g.fields.map((f,i)=>{
    const kind=f[3];
    return `<label><span><b>${'ABC'[i]}</b>${esc(f[l])}</span><input type="number" autocomplete="off" step="${'zi'.includes(kind)?'1':'any'}" min="${kind==='i'?1:kind==='p'?0.000001:0}" max="${kind==='%'?100:1e9}" required value="${f[2]}" readonly></label>`;
  }).join('')}</div>
<div class="answer"><span>${g.metric[l]}</span><output id="answer" data-unit="${unit(g,l)}">${Number(g.expected.toPrecision(6))} ${unit(g,l)}</output>
<code>${esc(g.equation)}${g.equation.includes('⌈')?t(' · ⌈ ⌉ rounds up',' · ⌈ ⌉ 表示向上取整'):''}</code></div>
<h2>${t('Before you decide','下一步怎么验证')}</h2><p>${esc(g.check[l])}</p>
<div id="tools" hidden><button id="copy" type="button">${t('Copy guide link','复制手册链接')}</button>
<button type="button" id="print">${t('Print / PDF','打印 / PDF')}</button>
<span role="status" id="message"></span></div></article>
<aside><div class="kicker">${t('NASA source records','NASA 技术原文')}</div>
<ol>${g.rows.map(r=>`<li><a href="https://technology.nasa.gov/patent/${r.id}" target="_blank" rel="noreferrer"><small>${r.id} ↗</small><span lang="en">${esc(r.title)}</span></a></li>`).join('')}</ol>
<div class="fine">${t('Catalog snapshot','目录快照')} ${catalog.checked.slice(0,10)}</div>
<div class="handoff"><h2>${t('Compare these three','对比这三项技术')}</h2>
<p>${t('Open the free preview with these IDs. A custom worksheet costs $49 once and includes seven days of access.','将三个编号带入免费预览。生成自选工作表需一次支付 49 美元，提供 7 天访问。')}</p>
<a class="button" id="workbook" href="/workbook/?ids=${ids}&amp;lang=${locales[l]}">${t('Open workbook','打开工作表')} →</a></div>
</aside></div>
<a class="more" href="${path(more,l)}"><small>${t('Related guide','相关手册')}</small><span>${esc(more.title[l])} →</span></a>`;
}
export async function build(){
  for (let l=0;l<2;l++){
    for (const g of [null,...guides]){
      const dir=resolve(root,'public'+path(g,l));
      await mkdir(dir,{recursive:true});
      await writeFile(dir+'/index.html',page(g,l));
    }
    await writeFile(resolve(root,'public'+feed(l)),rss(l));
  }
  const rounds=guides.map(g=>({
    problem:g.title[1],
    change:g.role[1]+'可计算'+g.metric[1]+'。'+g.check[1],
    check:'已交叉核对目录条目 '+g.rows.map(r=>r.id).join('、')+'。假设输入 '+g.fields.map(f=>f[2]).join('、')+'，算得 '+Number(g.expected.toPrecision(6))+' '+unit(g,1)+'。',
    evidence:'public'+path(g,1)+'index.html'
  }));
  const folder=resolve(root,'docs/rounds');
  await mkdir(folder,{recursive:true});
  await writeFile(folder+'/guides.json',JSON.stringify(rounds,null,2)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build();
