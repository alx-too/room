// 示例题库：每门课一组演示题，用于让老师/同学“零准备”立即看到“例题 → 考点命中”的效果。
// expected 仅用于校验脚本和后续可能的“参考答案”展示，不影响分析流程。
export const DEMO_SETS = [
  {
    id: 'higher-math',
    name: '高等数学',
    courseName: '高等数学',
    fileName: '高数期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'function-limit' },
      { number: 2, concept: 'derivative-rules' },
      { number: 3, concept: 'lhopital-rule' },
      { number: 4, concept: 'monotonicity-extrema' },
      { number: 5, concept: 'substitution-integral' },
      { number: 6, concept: 'curve-integral' },
      { number: 7, concept: 'conditional-extrema' }
    ],
    text: `高等数学 · 期末突击练习（演示卷）

1. 求极限 lim_{x→0} (sin 3x)/(2x)，并说明用到了哪个重要极限公式。
2. 设 y = ln(1+x^2)，用复合函数求导的链式法则求导数 y'，并指出易错点。
3. 求极限 lim_{x→0} (e^x - 1 - x)/x^2，说明是否满足洛必达法则的使用条件。
4. 已知 f(x) = x^3 - 3x^2 + 2，求单调区间、极值点和凹凸性。
5. 用换元法求 x e^{x^2} 的积分：令 u = x^2，写出 du 与代换后的积分式，再还原为关于 x 的结果。
6. 计算曲线积分 ∮_L (x^2 - y) dx + (x + y^2) dy，L 为逆时针正方形边界，用格林公式化为二重积分。
7. 求 f(x,y) = x^2 + y^2 在约束条件 x + y = 1 下的条件极值，用拉格朗日乘数法求解。`
  },
  {
    id: 'linear-algebra',
    name: '线性代数',
    courseName: '线性代数',
    fileName: '线代期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'matrix-operations' },
      { number: 2, concept: 'matrix-determinant' },
      { number: 3, concept: 'inverse-matrix' },
      { number: 4, concept: 'matrix-rank' },
      { number: 5, concept: 'linear-equations' },
      { number: 6, concept: 'cramer-rule' }
    ],
    text: `线性代数 · 期末突击练习（演示卷）

1. 计算矩阵 A 与 B 的乘积 AB，并判断矩阵乘法是否满足交换律。
2. 计算三阶行列式 det(A) 的值，A 为一个给定的 3×3 矩阵。
3. 求矩阵 A 的逆矩阵 A^{-1}，并验证 A A^{-1} = E。
4. 求矩阵 A 的秩 rank(A)，并判断矩阵是否满秩。
5. 用高斯消元法求解线性方程组，判断是唯一解、无穷多解还是无解。
6. 用克拉默法则求解三元线性方程组，说明其使用条件与系数行列式的要求。`
  },
  {
    id: 'probability',
    name: '概率统计',
    courseName: '概率统计',
    fileName: '概统期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'combinatorics' },
      { number: 2, concept: 'bayes' },
      { number: 3, concept: 'random-variables' },
      { number: 4, concept: 'expectation-variance' },
      { number: 5, concept: 'common-distributions' },
      { number: 6, concept: 'geometric-probability' }
    ],
    text: `概率统计 · 期末突击练习（演示卷）

1. 从 5 个不同球中任取 2 个，用排列组合计算取法总数，并求取到某两球的古典概率。
2. 已知 P(A)、P(B|A)、P(B|Ā)，用全概率公式求 P(B)，再用贝叶斯公式求 P(A|B)。
3. 设离散型随机变量 X 的分布列为 P(X=x_i)=p_i，求分布函数 F(x) 并判断其性质。
4. 求随机变量 X 的数学期望 E(X) 与方差 Var(X)。
5. 设 X ~ B(n,p)，写出二项分布的概率质量函数；设 Y ~ N(μ,σ^2)，写出正态分布的密度函数。
6. 在区间 [0,1] 上随机取一点，用几何概型求该点落在子区间 [0.2,0.6] 内的概率。`
  }
];
