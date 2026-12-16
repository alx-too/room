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
  },
  {
    id: 'physics',
    name: '大学物理',
    courseName: '大学物理',
    fileName: '大学物理期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'kinematics' },
      { number: 2, concept: 'dynamics' },
      { number: 3, concept: 'work-energy' },
      { number: 4, concept: 'momentum' },
      { number: 5, concept: 'rigid-body' },
      { number: 6, concept: 'oscillation' },
      { number: 7, concept: 'waves' },
      { number: 8, concept: 'thermodynamics' },
      { number: 9, concept: 'optics' },
      { number: 10, concept: 'electrostatics' },
      { number: 11, concept: 'magnetism' }
    ],
    text: `大学物理 · 期末突击练习（演示卷）

1. 一质点沿直线运动，运动方程为 x = 3t^2 + 2t，求 t=2s 时的速度和加速度。
2. 用牛顿第二定律分析斜面上物体的受力，画出受力图并求加速度。
3. 用动能定理求物体从静止沿光滑斜面下滑到底端时的速度。
4. 两物体发生完全非弹性碰撞，用动量守恒定律求碰后共同速度。
5. 求质量为 m、半径为 R 的均匀圆盘绕中心轴的转动惯量。
6. 一弹簧振子做简谐振动，振幅为 A、角频率为 ω，写出振动方程。
7. 一列机械波沿 x 轴正方向传播，波长为 λ，求波速。
8. 用热力学第一定律求等温过程中理想气体吸收的热量。
9. 双缝干涉实验中，求相邻明条纹的间距。
10. 用高斯定律求均匀带电球面外部的电场强度。
11. 用楞次定律判断闭合线圈中感应电流的方向。`
  },
  {
    id: 'discrete-math',
    name: '离散数学',
    courseName: '离散数学',
    fileName: '离散数学期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'propositional-logic' },
      { number: 2, concept: 'predicate-logic' },
      { number: 3, concept: 'set-theory' },
      { number: 4, concept: 'relations' },
      { number: 5, concept: 'functions' },
      { number: 6, concept: 'counting' },
      { number: 7, concept: 'graph-theory' },
      { number: 8, concept: 'trees' },
      { number: 9, concept: 'boolean-algebra' },
      { number: 10, concept: 'number-theory' }
    ],
    text: `离散数学 · 期末突击练习（演示卷）

1. 构造命题 (p→q)∧p 的真值表，判断是否为重言式。
2. 用量词否定规则写出“所有人都不喜欢某些食物”的否定。
3. 求集合 A={1,2} 的幂集，并用容斥原理计算并集元素个数。
4. 判断关系 R 是否自反、对称、传递，是否为等价关系。
5. 判断映射 f 是否为单射、满射、双射。
6. 用鸽巢原理证明：任意 6 人中必有两个人生日在同一个月。
7. 判断图 G 是否存在欧拉回路。
8. 求图 G 的最小生成树。
9. 用卡诺图化简布尔函数。
10. 用欧几里得算法求 gcd(252, 105)。`
  },
  {
    id: 'data-structures',
    name: '数据结构与算法',
    courseName: '数据结构与算法',
    fileName: '数据结构期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'dsa-complexity' },
      { number: 2, concept: 'dsa-linear-list' },
      { number: 3, concept: 'dsa-stack-queue' },
      { number: 4, concept: 'dsa-array-string' },
      { number: 5, concept: 'dsa-tree' },
      { number: 6, concept: 'dsa-bst' },
      { number: 7, concept: 'dsa-heap' },
      { number: 8, concept: 'dsa-graph-traversal' },
      { number: 9, concept: 'dsa-shortest-path' },
      { number: 10, concept: 'dsa-sorting' },
      { number: 11, concept: 'dsa-search' },
      { number: 12, concept: 'dsa-dp' }
    ],
    text: `数据结构与算法 · 期末突击练习（演示卷）

1. 分析下列算法的时间复杂度，说明最坏情况与平均情况的区别。
2. 在单链表中删除指定结点，写出算法步骤并说明头结点如何处理。
3. 用栈判断括号是否匹配，并说明循环队列的判满条件。
4. 用 KMP 算法求模式串的 next 数组并完成字符串模式匹配。
5. 已知一棵二叉树的先序遍历和中序遍历序列，求其后序遍历。
6. 在二叉搜索树中插入结点后如何保持平衡，说明 AVL 树的旋转操作。
7. 用数组实现最大堆，说明建堆时上浮与下沉的过程。
8. 用邻接表存储图，写出深度优先遍历与广度优先遍历算法，并判断拓扑排序是否存在环。
9. 用 Dijkstra 算法求单源最短路径，并用 Kruskal 算法求最小生成树。
10. 写出快速排序的划分过程，分析平均时间复杂度与排序稳定性。
11. 用二分查找在有序表中查找元素，并计算散列表的平均查找长度。
12. 写出 0-1 背包问题的状态转移方程，说明动态规划与贪心的区别。`
  },
  {
    id: 'circuit-analysis',
    name: '电路分析基础',
    courseName: '电路分析基础',
    fileName: '电路分析期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'circuit-basics' },
      { number: 2, concept: 'circuit-kcl-kvl' },
      { number: 3, concept: 'circuit-theorems' },
      { number: 4, concept: 'circuit-transient' },
      { number: 5, concept: 'circuit-sinusoidal' },
      { number: 6, concept: 'circuit-resonance' },
      { number: 7, concept: 'circuit-three-phase' },
      { number: 8, concept: 'circuit-two-port' },
      { number: 9, concept: 'circuit-opamp' },
      { number: 10, concept: 'circuit-coupled' }
    ],
    text: `电路分析基础 · 期末突击练习（演示卷）

1. 已知电阻串联与并联，求等效电阻和各支路电流，并判断元件是发出还是吸收功率。
2. 用基尔霍夫定律列写节点电流方程和回路电压方程，求各支路电流。
3. 用戴维南定理求含源二端网络的等效电路，并用最大功率传输求负载功率。
4. 电路换路后，用换路定律求初始值和时间常数，写出 RC 电路的零输入响应。
5. 用相量法求正弦稳态电路的复阻抗、有功功率和功率因数。
6. 求串联谐振电路的谐振频率、品质因数和通频带。
7. 对称三相电路接成星形，求线电压与相电压的关系及三相功率。
8. 求二端口网络的 Z 参数和 Y 参数。
9. 理想运放组成的反相放大电路，用虚短虚断求输入输出关系。
10. 含耦合电感的电路，标出同名端并求互感电压。`
  },
  {
    id: 'ode',
    name: '常微分方程',
    courseName: '常微分方程',
    fileName: '常微分方程期末突击练习（演示）.txt',
    expected: [
      { number: 1, concept: 'ode-separable' },
      { number: 2, concept: 'ode-linear-first' },
      { number: 3, concept: 'ode-second-order' },
      { number: 4, concept: 'ode-nonhomogeneous' },
      { number: 5, concept: 'ode-laplace' },
      { number: 6, concept: 'ode-series' },
      { number: 7, concept: 'ode-system' },
      { number: 8, concept: 'ode-stability' }
    ],
    text: `常微分方程 · 期末突击练习（演示卷）

1. 求解可分离变量微分方程，并求满足初值条件的特解。
2. 用积分因子求解一阶线性微分方程。
3. 求二阶常系数齐次线性微分方程的通解，写出特征方程并讨论重根与复根。
4. 用待定系数法求非齐次方程的一个特解，说明自由项类型。
5. 用拉普拉斯变换求解初值问题，并说明初值定理与卷积定理。
6. 用幂级数解法求方程的级数解并确定收敛区间。
7. 求解微分方程组，用特征值法写出基解矩阵。
8. 求平衡点并判断其稳定性，画出相轨线。`
  }
];
