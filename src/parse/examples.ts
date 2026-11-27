export const SAMPLE_JSON = `{
  "questions": [
    {
      "id": "sample-d1-01",
      "domain": 1,
      "stem": "审计证据的“适当性”主要关注什么？",
      "choices": [
        "证据的数量是否足够多",
        "证据是否相关且来源可靠",
        "审计报告的印刷成本",
        "项目组的出差天数"
      ],
      "answer": "B",
      "explanation": "适当性看质量：相关、可靠。数量属于充分性。",
      "source": "自编样例"
    }
  ]
}
`

export const SAMPLE_CSV = `id,domain,stem,choiceA,choiceB,choiceC,choiceD,answer,explanation,source
sample-d2-01,2,风险偏好通常由谁负责确定？,一线值班人员,董事会或同等治理机构,渗透测试供应商,单个项目的开发人员,B,风险偏好属于治理决策。,自编样例
`

export const SAMPLE_GIFT = `$CATEGORY: 领域5

::sample-d5-01::最小权限原则指的是什么？ {
=每个主体只获得完成职责所必需的权限
~全体员工共用管理员账号
~权限授予后不再复查
~把密钥发到公开频道
####权限应与职责相称，并保持可复查。
}
`
