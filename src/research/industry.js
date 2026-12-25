// Public sample and illustrative data for local development. No customer records.
export const industry = [
  {
    "id": "battery",
    "title": [
      "电芯超声检测",
      "Ultrasonic battery cell inspection"
    ],
    "question": [
      "不拆解电芯，怎样在现有产线节拍内区分可疑内部异常、正常状态差异和声耦合失效？",
      "How can an inline screen distinguish a possible internal anomaly from normal cell variation or poor acoustic coupling without opening a cell?"
    ],
    "keywords": [
      "电芯超声检测",
      "Ultrasonic battery cell inspection"
    ],
    "experiment": [
      "示例 · 先用两组模拟数据对比相同输入条件下的输出，再列出实际测量所需的仪器。",
      "Demo · Compare two simulated data sets under identical inputs. List the instruments needed to collect real measurements."
    ],
    "priorities": {
      "performance": [
        "示例 · 对比同一输入下的输出。",
        "Demo · Compare outputs for the same input."
      ],
      "retrofit": [
        "示例 · 标出需要重新设计的接口。",
        "Demo · List interfaces that would need a redesign."
      ],
      "reliability": [
        "示例 · 记录重复试验的极差。",
        "Demo · Record the range across repeated trials."
      ],
      "cost": [
        "示例 · 汇总材料和装配时间的变化。",
        "Demo · Compare material costs and assembly time."
      ]
    },
    "records": [
      {
        "id": "US12025586B2",
        "title": "Systems, methods, and devices for health monitoring of an energy storage device",
        "url": "https://patents.google.com/patent/US12025586B2/en",
        "priority": "2013-08-15",
        "published": "2024-07-02",
        "family": "52468806",
        "applicant": "University of Maryland, College Park",
        "route": [
          "自动输送与分流",
          "Conveyor and sorting control"
        ],
        "fit": [
          "performance",
          "retrofit"
        ],
        "locator": [
          "权利要求 1，检测平台、对置接收器与步骤 (a)–(b)",
          "Claim 1, platform, opposing receiver and steps (a)–(b)"
        ],
        "mechanism": [
          "输送系统把电芯送入检测平台。至少一组对置收发器测量透射超声。控制器根据传感信号评估电芯状态，并据此指挥后续输送。",
          "A conveyor brings a cell to a test platform with at least one opposed source and receiver measuring transmitted ultrasound. The controller evaluates cell state from the signals and directs onward transport accordingly."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「自动输送与分流」的使用条件？",
          "Demo · Do the available data cover the operating conditions for conveyor and sorting control?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「自动输送与分流」的输入、输出与测量误差。",
          "Demo · Compare conveyor and sorting control against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "WO2025052491A1",
        "title": "System for non-contact, rapid ultrasonic testing of batteries",
        "url": "https://patents.google.com/patent/WO2025052491A1/en",
        "priority": "2023-09-10",
        "published": "2025-03-13",
        "family": "93119820",
        "applicant": "Individual",
        "route": [
          "非接触面阵透射",
          "Noncontact array transmission"
        ],
        "fit": [
          "retrofit",
          "performance"
        ],
        "locator": [
          "权利要求 1–2，阵列 102a 与 102b、节点 106",
          "Claims 1–2, arrays 102a and 102b, node 106"
        ],
        "mechanism": [
          "两个匹配的二维阵列分居电池两侧，一侧发射，另一侧接收透射后的衰减信号。显示模块呈现各区域信息。权利要求 2 另加入边缘计算节点。",
          "Matching two-dimensional arrays face opposite sides of a battery. One transmits and the other measures the attenuated signals for a spatial display. Claim 2 adds an edge computing node."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「非接触面阵透射」的使用条件？",
          "Demo · Do the available data cover the operating conditions for noncontact array transmission?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「非接触面阵透射」的输入、输出与测量误差。",
          "Demo · Compare noncontact array transmission against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US10132781B2",
        "title": "Apparatus and method for determining state of change (SOC) and state of health (SOH) of electrical cells",
        "url": "https://patents.google.com/patent/US10132781B2/en",
        "priority": "2015-01-30",
        "published": "2018-11-20",
        "family": "56552984",
        "applicant": "Princeton University",
        "route": [
          "声波时延参照",
          "Acoustic time-of-flight reference"
        ],
        "fit": [
          "reliability",
          "cost"
        ],
        "locator": [
          "权利要求 1、3、5，透射或反射飞行时间与参照数据",
          "Claims 1, 3 and 5, transmission or reflection timing against reference data"
        ],
        "mechanism": [
          "比较声波穿过电池的时间或对侧回波返回的时间与参考值，据此推断电池特征。荷电状态与健康状态分别出现在从属项。该处声波方法的表述宽于超声。",
          "Travel times through a battery or back from its opposite face are compared with reference timings to infer a battery characteristic. Dependent claims identify state of charge and state of health. The cited sound-based approach is broader than ultrasound."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「声波时延参照」的使用条件？",
          "Demo · Do the available data cover the operating conditions for acoustic time-of-flight reference?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「声波时延参照」的输入、输出与测量误差。",
          "Demo · Compare acoustic time-of-flight reference against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US20250146981A1",
        "title": "Systems and methods for ultrasound inspection of battery cells",
        "url": "https://patents.google.com/patent/US20250146981A1/en",
        "priority": "2023-11-03",
        "published": "2025-05-08",
        "family": "95562311",
        "applicant": "Titan Advanced Energy Solutions Inc",
        "route": [
          "绝缘液中逐点对准",
          "Point alignment in insulating fluid"
        ],
        "fit": [
          "retrofit",
          "reliability"
        ],
        "locator": [
          "权利要求 1–2，移动机构、目标点和检测介质",
          "Claims 1–2, transport module, target points and inspection medium"
        ],
        "mechanism": [
          "示例 · 查阅 US20250146981A1 中与「绝缘液中逐点对准」有关的原文。",
          "Demo · Review US20250146981A1 for the description of point alignment in insulating fluid."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「绝缘液中逐点对准」的使用条件？",
          "Demo · Do the available data cover the operating conditions for point alignment in insulating fluid?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「绝缘液中逐点对准」的输入、输出与测量误差。",
          "Demo · Compare point alignment in insulating fluid against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US20200284766A1",
        "title": "Ultrasonic scanning device and an application and method thereof",
        "url": "https://patents.google.com/patent/US20200284766A1/en",
        "priority": "2018-09-14",
        "published": "2020-09-10",
        "family": "65181323",
        "applicant": "Jiangsu Jitri Hust Intelligent Equipment Technology Co Ltd",
        "route": [
          "双滚筒接触耦合",
          "Paired rolling contact"
        ],
        "fit": [
          "cost",
          "performance"
        ],
        "locator": [
          "权利要求 1，平行滚筒与面接触。说明书锂离子电池检测应用",
          "Claim 1, parallel rollers and surface contact. Description of lithium-ion battery testing"
        ],
        "mechanism": [
          "示例 · 查阅 US20200284766A1 中与「双滚筒接触耦合」有关的原文。",
          "Demo · Review US20200284766A1 for the description of paired rolling contact."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「双滚筒接触耦合」的使用条件？",
          "Demo · Do the available data cover the operating conditions for paired rolling contact?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「双滚筒接触耦合」的输入、输出与测量误差。",
          "Demo · Compare paired rolling contact against the current design. Log inputs, outputs and measurement error."
        ]
      }
    ]
  },
  {
    "id": "torque",
    "title": [
      "机器人关节扭矩传感",
      "Robot joint torque sensing"
    ],
    "question": [
      "机器人关节在换向和偏载时怎样分辨真实扭矩、结构变形与读出误差，同时适配现有轴向空间？",
      "How can a robot joint distinguish torque from off-axis deflection and readout errors during reversals within its existing axial envelope?"
    ],
    "keywords": [
      "机器人关节扭矩传感",
      "Robot joint torque sensing"
    ],
    "experiment": [
      "示例 · 先用两组模拟数据对比相同输入条件下的输出，再列出实际测量所需的仪器。",
      "Demo · Compare two simulated data sets under identical inputs. List the instruments needed to collect real measurements."
    ],
    "priorities": {
      "performance": [
        "示例 · 对比同一输入下的输出。",
        "Demo · Compare outputs for the same input."
      ],
      "retrofit": [
        "示例 · 标出需要重新设计的接口。",
        "Demo · List interfaces that would need a redesign."
      ],
      "reliability": [
        "示例 · 记录重复试验的极差。",
        "Demo · Record the range across repeated trials."
      ],
      "cost": [
        "示例 · 汇总材料和装配时间的变化。",
        "Demo · Compare material costs and assembly time."
      ]
    },
    "records": [
      {
        "id": "US10352793B2",
        "title": "Torque sensor and method for detecting torques occurring on or in a joint of an articulated arm robot",
        "url": "https://patents.google.com/patent/US10352793B2/en",
        "priority": "2014-06-02",
        "published": "2019-07-16",
        "family": "53298351",
        "applicant": "KUKA Roboter GmbH",
        "route": [
          "应变桥交叉校验",
          "Strain bridge cross-check"
        ],
        "fit": [
          "reliability",
          "performance"
        ],
        "locator": [
          "权利要求 1，四个测量辐条、相邻半桥与桥压比较",
          "Claim 1, four spokes, adjacent gauges per half-bridge and voltage comparison"
        ],
        "mechanism": [
          "四个径向辐条两侧布置应变片。相邻辐条上的应变片组成半桥，至少两组桥路的输出交叉比较，用来发现扭矩测量误差。",
          "Gauges on opposite faces of four radial spokes feed half-bridges that pair adjacent spokes. Comparing outputs from at least two bridges provides a check for torque measurement errors."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「应变桥交叉校验」的使用条件？",
          "Demo · Do the available data cover the operating conditions for strain bridge cross-check?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「应变桥交叉校验」的输入、输出与测量误差。",
          "Demo · Compare strain bridge cross-check against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US12042929B2",
        "title": "Sensing assembly, force and torque sensor assembly, robot joint and robot",
        "url": "https://patents.google.com/patent/US12042929B2/en",
        "priority": "2021-06-17",
        "published": "2024-07-23",
        "family": "84526819",
        "applicant": "Shanghai Flexiv Robotics Technology Co Ltd",
        "route": [
          "成对霍尔方向分辨",
          "Paired Hall sensing"
        ],
        "fit": [
          "reliability",
          "cost"
        ],
        "locator": [
          "权利要求 1，两个正交位移方向。图 14 的机器人关节示例",
          "Claim 1, perpendicular motion directions. Figure 14, robot joint example"
        ],
        "mechanism": [
          "示例 · 查阅 US12042929B2 中与「成对霍尔方向分辨」有关的原文。",
          "Demo · Review US12042929B2 for the description of paired hall sensing."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「成对霍尔方向分辨」的使用条件？",
          "Demo · Do the available data cover the operating conditions for paired hall sensing?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「成对霍尔方向分辨」的输入、输出与测量误差。",
          "Demo · Compare paired hall sensing against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US11898922B2",
        "title": "Torque sensor, robot, and torque calculation method",
        "url": "https://patents.google.com/patent/US11898922B2/en",
        "priority": "2019-10-24",
        "published": "2024-02-13",
        "family": "75619709",
        "applicant": "Yaskawa Electric Corp",
        "route": [
          "环内光学读出",
          "Optical readout between rings"
        ],
        "fit": [
          "performance",
          "cost"
        ],
        "locator": [
          "权利要求 1–2，标尺、探测器基板与连接件间隙",
          "Claims 1–2, scale, detector board and spaces between connectors"
        ],
        "mechanism": [
          "示例 · 查阅 US11898922B2 中与「环内光学读出」有关的原文。",
          "Demo · Review US11898922B2 for the description of optical readout between rings."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「环内光学读出」的使用条件？",
          "Demo · Do the available data cover the operating conditions for optical readout between rings?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「环内光学读出」的输入、输出与测量误差。",
          "Demo · Compare optical readout between rings against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "EP4043164A1",
        "title": "A combined position and torque sensor unit for a robot joint axis module",
        "url": "https://patents.google.com/patent/EP4043164A1/en",
        "priority": "2021-02-16",
        "published": "2022-08-17",
        "family": "77520486",
        "applicant": "Hengstler GmbH",
        "route": [
          "双编码器共用接口",
          "Dual encoders on one interface"
        ],
        "fit": [
          "retrofit",
          "cost"
        ],
        "locator": [
          "权利要求 1–2，编码器 5 与 21、联接件 15、单缆接口 9",
          "Claims 1–2, encoders 5 and 21, coupling 15 and single-cable interface 9"
        ],
        "mechanism": [
          "两个编码器分别读取驱动输出轴与关节输出轴，轴间由扭矩联接件连接。接口经单根线缆传输位置数据。第二项包括由这些数据计算轴间扭矩的选项。",
          "Encoders read the motor drive output and joint output on either side of a torque coupling. One cable carries position data. Claim 2 includes the option of calculating torque between the shafts from those data."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「双编码器共用接口」的使用条件？",
          "Demo · Do the available data cover the operating conditions for dual encoders on one interface?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「双编码器共用接口」的输入、输出与测量误差。",
          "Demo · Compare dual encoders on one interface against the current design. Log inputs, outputs and measurement error."
        ]
      },
      {
        "id": "US11892364B2",
        "title": "Torque sensor using coupled loads and fewer strain gages",
        "url": "https://patents.google.com/patent/US11892364B2/en",
        "priority": "2022-02-10",
        "published": "2024-02-06",
        "family": "87312686",
        "applicant": "ATI Industrial Automation Inc",
        "route": [
          "开槽应变梁",
          "Slotted strain beam"
        ],
        "fit": [
          "cost",
          "performance"
        ],
        "locator": [
          "权利要求 1、17，径向槽、测量梁与关节执行器",
          "Claims 1 and 17, radial slot, instrumentation beam and joint actuator"
        ],
        "mechanism": [
          "在圆板中心与外缘之间开孔及径向槽，形成与板等厚的测量梁。梁上应变片的电阻变化转成电压信号。第 17 项明确了关节执行器和臂段之间的安装关系。",
          "Cutouts and radial slots in a circular plate define a sensing beam with the plate’s thickness. A strain gauge on the beam converts resistance changes into a voltage through its circuit. Claim 17 identifies the joint actuator and arm segment mounting arrangement."
        ],
        "gap": [
          "示例 · 现有数据是否覆盖「开槽应变梁」的使用条件？",
          "Demo · Do the available data cover the operating conditions for slotted strain beam?"
        ],
        "test": [
          "示例 · 以现用方案为对照，记录「开槽应变梁」的输入、输出与测量误差。",
          "Demo · Compare slotted strain beam against the current design. Log inputs, outputs and measurement error."
        ]
      }
    ]
  }
];
