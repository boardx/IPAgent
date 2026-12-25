// Public sample and illustrative data for local development. No customer records.
export const guidance = {
  "searchTerms": {
    "luggage": [
      "(caster OR castor OR wheel) AND (elastomer OR damping) AND (swivel OR axle)",
      "(trolley OR cart OR suitcase) AND (vibration OR noise) AND (mount OR spoke)"
    ],
    "cup": [
      "\"cup lid\" AND seal",
      "vent AND cup"
    ],
    "solar": [
      "\"solar panel\" AND cleaning",
      "photovoltaic AND dust"
    ],
    "battery": [
      "battery AND ultrasound",
      "cell AND \"acoustic inspection\""
    ],
    "torque": [
      "\"torque sensor\" AND robot",
      "actuator AND \"strain gauge\""
    ]
  },
  "stagePlan": {
    "prototype": [
      [
        "原型取舍",
        "Prototype selection"
      ],
      [
        "先用基线模型复现问题。分别只改变 A 或 B 的一个作用因素，记录其余接口不变的证据。若基线问题不能重现，暂停制作新样件。",
        "Reproduce the failure in a baseline model. Change one factor for A or B separately and document the unchanged interfaces. If the failure cannot be reproduced, defer a new build."
      ],
      [
        "保留同时满足首要目标和次要约束的方案。若两者都通过，再按改动的接口数选择下一版原型。记录一个足以推翻选择的结果。",
        "Keep only candidates passing both the main target and the secondary limit. If both qualify, prototype the one with fewer interface changes. Record one result that would reverse the choice."
      ]
    ],
    "production": [
      [
        "量产评审",
        "Production review"
      ],
      [
        "示例 · 绘制变更前后的流程图。",
        "Demo · Draw a process map before and after the change."
      ],
      [
        "示例 · 核对新增工序是否符合时间预算。",
        "Demo · Check whether the extra steps fit the time budget."
      ]
    ],
    "review": [
      [
        "立项评审",
        "Project review"
      ],
      [
        "示例 · 列出两个设计各自需要的证据。",
        "Demo · List the evidence required for each design."
      ],
      [
        "示例 · 安排一次能区分两个设计的试验。",
        "Demo · Plan one test that can distinguish the two designs."
      ]
    ]
  },
  "marketPlan": {
    "US": [
      [
        "美国",
        "United States"
      ],
      [
        "请核对美国同族中的申请、授权文本和相关继续申请。拟在美国发生的制造、进口和销售行为分别需要复核哪些权利要求？",
        "Check the US applications, grants and related continuations in each family. Which claims need review for planned manufacture, import and sale in the US?"
      ]
    ],
    "CN": [
      [
        "中国大陆",
        "Mainland China"
      ],
      [
        "示例 · 请专业人士核对目标地区的公开记录与日期。",
        "Demo · Ask a qualified adviser to verify published records and dates for the chosen territory."
      ]
    ],
    "EP": [
      [
        "欧洲",
        "Europe"
      ],
      [
        "示例 · 请专业人士核对目标地区的公开记录与日期。",
        "Demo · Ask a qualified adviser to verify published records and dates for the chosen territory."
      ]
    ],
    "JP": [
      [
        "日本",
        "Japan"
      ],
      [
        "示例 · 请专业人士核对目标地区的公开记录与日期。",
        "Demo · Ask a qualified adviser to verify published records and dates for the chosen territory."
      ]
    ],
    "KR": [
      [
        "韩国",
        "South Korea"
      ],
      [
        "示例 · 请专业人士核对目标地区的公开记录与日期。",
        "Demo · Ask a qualified adviser to verify published records and dates for the chosen territory."
      ]
    ],
    "other": [
      [
        "其他地区",
        "Other"
      ],
      [
        "示例 · 请专业人士核对目标地区的公开记录与日期。",
        "Demo · Ask a qualified adviser to verify published records and dates for the chosen territory."
      ]
    ]
  },
  "pivot": {
    "luggage": [
      [
        "把振动分为轮缘输入和箱壳放大。保留原轮组，在箱内加等重、不同阻尼的可拆材料，检查箱壳加速度是否随噪声同步变化。",
        "Separate vibration at the rim from shell amplification. Keep the existing wheel assembly and compare removable equal-mass liners with different damping. Does shell acceleration track the noise?"
      ],
      [
        "把直行和斜向过缝分开。若只在斜向出现噪声峰，先查横向间隙和接触痕迹，再改变竖向刚度。",
        "Separate straight and oblique crossings. If the noise peak occurs only at an angle, inspect lateral play and witness marks before changing vertical stiffness."
      ]
    ],
    "cup": [
      [
        "示例 · 固定输入，仅改变一个参数，复核输出差异。",
        "Demo · Hold the input constant and compare outputs after changing one parameter."
      ],
      [
        "示例 · 恢复原参数，更换输入，检查差异是否仍然存在。",
        "Demo · Restore the original parameter. Change the input and check whether the difference persists."
      ]
    ],
    "solar": [
      [
        "示例 · 固定输入，仅改变一个参数，复核输出差异。",
        "Demo · Hold the input constant and compare outputs after changing one parameter."
      ],
      [
        "示例 · 恢复原参数，更换输入，检查差异是否仍然存在。",
        "Demo · Restore the original parameter. Change the input and check whether the difference persists."
      ]
    ],
    "battery": [
      [
        "示例 · 固定输入，仅改变一个参数，复核输出差异。",
        "Demo · Hold the input constant and compare outputs after changing one parameter."
      ],
      [
        "示例 · 恢复原参数，更换输入，检查差异是否仍然存在。",
        "Demo · Restore the original parameter. Change the input and check whether the difference persists."
      ]
    ],
    "torque": [
      [
        "示例 · 固定输入，仅改变一个参数，复核输出差异。",
        "Demo · Hold the input constant and compare outputs after changing one parameter."
      ],
      [
        "示例 · 恢复原参数，更换输入，检查差异是否仍然存在。",
        "Demo · Restore the original parameter. Change the input and check whether the difference persists."
      ]
    ],
    "custom": [
      [
        "示例 · 固定输入，仅改变一个参数，复核输出差异。",
        "Demo · Hold the input constant and compare outputs after changing one parameter."
      ],
      [
        "示例 · 恢复原参数，更换输入，检查差异是否仍然存在。",
        "Demo · Restore the original parameter. Change the input and check whether the difference persists."
      ]
    ]
  }
};
