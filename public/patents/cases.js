// Each entry represents one publication. Family IDs follow Google Patents.
// Localized strings use [zh, en]. Test thresholds are proposals, not observations.
export const cases = [
  {
    id: "luggage",
    question: [
      "怎样让拉杆箱过地砖缝时更安静，又不增加拉力？",
      "How can a suitcase roll more quietly over tile joints without adding drag?"
    ],
    keywords: ["行李箱 脚轮 减振", "luggage wheel vibration damping"],
    records: [
      {
        id: "EP2590531A1",
        title: "Lenkrolle für Koffer, Gepäckstücke, Transportbehälter od.dgl.",
        url: "https://patents.google.com/patent/EP2590531A1/de",
        priority: "2010-07-09", published: "2013-05-15", family: "44486908",
        applicant: "Sudhaus GmbH and Co KG",
        locator: ["权利要求 1、4，部件 3、6、7", "Claims 1 and 4, parts 3, 6 and 7"],
        mechanism: [
          "在脚轮转向轴靠近箱体的一端与安装座之间放置弹性件，隔开振动传到箱体的路径。",
          "An elastic element separates the upper end of the swivel shaft from its case mount to damp vibration traveling into the shell."
        ],
        gap: [
          "满载时弹性件会压缩多少？还要测转向间隙和噪声。",
          "Measure compression under full load, then check steering play and noise."
        ]
      },
      {
        id: "US7195322B2",
        title: "Vibration-proof wheels for wheeled luggage",
        url: "https://patents.google.com/patent/US7195322B2/en",
        priority: "2003-08-04", published: "2007-03-27", family: "34324491",
        applicant: "Chaw Khong Technology Co Ltd",
        locator: ["权利要求 1–2，上下两组斜槽", "Claims 1–2, upper and lower angled slots"],
        mechanism: [
          "轮轴与销钉分别沿两组斜槽移动，轮座内的弹簧吸收越过障碍时的冲击。",
          "Two pairs of angled slots guide the axle and pins as a spring inside the wheel housing absorbs shocks."
        ],
        gap: [
          "细砂进入斜槽后会不会卡滞或产生新的撞击声？",
          "Check whether grit in the slots causes binding or rattling."
        ]
      },
      {
        id: "US4707881A",
        title: "Luggage case and wheel roller or caster assembly therefor",
        url: "https://patents.google.com/patent/US4707881A/en",
        priority: "1984-09-06", published: "1987-11-24", family: "8192748",
        applicant: "Samsonite Corp",
        locator: ["权利要求 1–2，短轴法兰和箱壳凹槽", "Claims 1–2, axle flange and shell recess"],
        mechanism: [
          "短轴法兰通过弹性材料连接安装板。大冲击下，轮子会碰到凹槽上方的箱壳，限制行程。",
          "An elastomer joins the stub axle flange to a mounting plate. A severe jolt brings the wheel against the overhanging shell, limiting travel."
        ],
        gap: [
          "要确认常见砖缝是否也会触发碰壳，并测量接触瞬间的噪声。",
          "Check whether ordinary tile joints trigger shell contact and measure the resulting sound peaks."
        ]
      }
    ],
    experiment: [
      "试验设想：保留原轮和轮架，仅在箱壳内侧贴局部阻尼片。与等重对照箱各以 15 kg 总重、1 m/s 过同一段砖缝 10 次。目标为 1 m 处平均峰值声级下降至少 3 dB(A)，平均拉力不增加。再核验贴片老化后的效果。",
      "Try a damping patch inside the shell with the wheel assembly unchanged. Run a weight-matched control and prototype at 15 kg each over the same joints 10 times at 1 m/s. Target a 3 dB(A) drop in mean peak level at 1 m with no rise in mean pulling force. Retest after adhesive aging."
    ]
  },
  {
    id: "cup",
    question: [
      "随行杯侧翻时怎样少漏水，又能轻松喝到水？",
      "How can a travel cup spill less on its side while staying easy to drink from?"
    ],
    keywords: ["防洒 杯盖 密封", "spill resistant drinking cup lid seal"],
    records: [
      {
        id: "WO2005032950A2",
        title: "Anti-spill device for cup and lid",
        url: "https://patents.google.com/patent/WO2005032950A2/en",
        priority: "2003-09-25", published: "2005-04-14", family: "34376504",
        applicant: "Sanson, LLC",
        locator: ["权利要求 1，杯夹、锁扣和密封件", "Claim 1, cup grip, latch and seal"],
        mechanism: [
          "弧形夹环抱住杯身，锁扣向下压住杯盖，柔性密封件从夹环伸到饮口并将其封住。",
          "A curved grip holds the cup while a latch presses the lid down. A flexible arm reaches across the lid to seal the drinking opening."
        ],
        gap: [
          "更换杯径或饮口位置后，密封件还能对准吗？测单手解锁所需的力。",
          "Check alignment across cup sizes and opening positions, then measure one-handed release force."
        ]
      },
      {
        id: "US20180279815A1",
        title: "Two-Piece Spill Proof Open Cup",
        url: "https://patents.google.com/patent/US20180279815A1/en",
        priority: "2017-03-28", published: "2018-10-04", family: "59152744",
        applicant: "",
        locator: ["权利要求 1、3，翻片与杯口凸缘", "Claims 1 and 3, flap and neck flange"],
        mechanism: [
          "翻片通过铰链连在盖体上，并预压在杯口凸缘上。杯盖下表面还有带通道的凸筋。",
          "A hinged flap on the lid presses against the neck flange. A raised bead on the underside of the lid contains channels."
        ],
        gap: [
          "反复弯折和清洗后，翻片预紧力、流量和侧漏量会怎样变化？",
          "Track flap preload, flow and leakage after repeated flexing and washing."
        ]
      },
      {
        id: "US20190270550A1",
        title: "Spill-proof Lid for Container",
        url: "https://patents.google.com/patent/US20190270550A1/en",
        priority: "2018-03-02", published: "2019-09-05", family: "67767596",
        applicant: "Gosili Inc",
        locator: ["权利要求 1、7，盖缘狭缝", "Claims 1 and 7, slits in the rim"],
        mechanism: [
          "盖缘有多道贯穿狭缝，与杯内腔相通。没有施加负压时，狭缝保持闭合。",
          "Several slits run through the rim into the interior cavity. They stay closed in the absence of suction."
        ],
        gap: [
          "需要多大吸力才能稳定出水？还要验证残渣是否让狭缝无法闭合。",
          "Measure suction needed for steady flow and check whether residue prevents the slits from closing."
        ]
      }
    ],
    experiment: [
      "试验设想：用旋转圆片同时控制饮口和通气孔。与现用杯盖各装 250 mL 常温水，重复 10 次。目标为关闭后侧放 60 秒每次漏水不超过 1 g，打开后同角度倾倒流量达到对照的 90%。再测含糖饮料干燥后的卡滞。",
      "Try a rotating disk that covers both the vent and spout. Compare with the current lid using 250 mL of room-temperature water over 10 trials. Target at most 1 g lost in each 60-second side test when closed and at least 90% of baseline flow at equal tilt when open. Check for sticking after sugary drinks dry."
    ]
  },
  {
    id: "solar",
    question: [
      "缺水地区怎样清除光伏板积灰，尽量少用水？",
      "How can solar panels shed dust where wash water is scarce?"
    ],
    keywords: ["光伏板 清洁 除尘", "photovoltaic panel dust removal cleaning"],
    records: [
      {
        id: "CN111974724A",
        title: "一种双自由度结构的光伏板清洁机器",
        url: "https://patents.google.com/patent/CN111974724A/zh",
        priority: "2020-08-24", published: "2020-11-24", family: "73443938",
        applicant: "Taishan University",
        locator: ["权利要求 1、5，图 7 的过滤箱 30 和滤板 31", "Claims 1 and 5, Fig. 7 for tank 30 and filter 31"],
        mechanism: [
          "软毛滚筒刷两侧设雾化喷头，橡胶刮板帮助聚水。下方收集箱内的过滤板处理回流水。",
          "Mist nozzles flank a soft roller brush. Rubber blades help collect runoff, which passes through a filter in the lower tank."
        ],
        gap: [
          "连续清洗后，滤板堵塞会如何影响每平方米补水量和板面残留？",
          "Measure makeup water per square meter and residue as the filter loads over successive passes."
        ]
      },
      {
        id: "CN203124299U",
        title: "一种太阳能电池板超声波智能除尘及静电消除清洁装置",
        url: "https://patents.google.com/patent/CN203124299U/zh",
        priority: "2013-03-22", published: "2013-08-14", family: "48932325",
        applicant: "周晓锋",
        locator: ["权利要求 1–3，振动刷与静电消除装置", "Claims 1–3, vibrating brush and static neutralizer"],
        mechanism: [
          "超声换能器带动带海绵的清洗刷振动，在刷洗前后进行静电消除，以减少静电吸附的灰尘。",
          "An ultrasonic transducer vibrates a sponge-faced brush. Static neutralization before and after brushing targets electrically attracted dust."
        ],
        gap: [
          "不同湿度下，加上静电消除步骤能多清除多少灰？还需测用水量与涂层磨损。",
          "Isolate the effect of neutralization at different humidity levels. Measure water use and coating wear."
        ]
      },
      {
        id: "US12438499B1",
        title: "Photovoltaic array cleaning system",
        url: "https://patents.google.com/patent/US12438499B1/en",
        priority: "2024-03-15", published: "2025-10-07", family: "96301101",
        applicant: "King Fahd University of Petroleum and Minerals",
        locator: ["权利要求 1，第二位置与压缩空气喷嘴", "Claim 1, second position and compressed-air nozzles"],
        mechanism: [
          "电机使阵列相对初始位置转动至少 105°，上下轨道间的压缩空气喷嘴可在这个位置吹除颗粒。",
          "A motor turns the array at least 105° from its starting position. Compressed-air nozzles between the tracks can dislodge particles in this position."
        ],
        gap: [
          "固定支架能否改造？要比较转动和供气耗电与清洁后多发的电量。",
          "Check retrofit space on fixed racks and compare rotation and air supply energy with the energy recovered."
        ]
      }
    ],
    experiment: [
      "试验设想：在固定倾角的光伏玻璃试片上，先干擦，仅对残留区点喷。与整面湿洗各用 5 片等量积灰试片。目标为平均用水量每平方米减半，平均透光率恢复至洁净值的 98% 以上。再做 100 次循环，检查划痕。",
      "Try a dry pass followed by spot misting on a fixed tilt. Compare with full wet cleaning on five equally soiled solar glass samples per group. Target half the mean water per square meter and at least 98% of clean-glass light transmission on average. Inspect for scratches after 100 cycles."
    ]
  }
]
