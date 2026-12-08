---
title: Radiance Field 辐射场主导的3D重建
description: Radiance Field 为3D重建提供了不同视角下光线变化的可能，该模型基于几何光学的原理，为每个像素设置颜色与密度参数空间，通过梯度下降优化大规模参数，最终得到逼真的3D场景。
permalink: /2026/12/08/Radiance-Field-辐射场主导的3D重建/
categories:
- Research
- Computer Vision
tags:
- Research
- Radiance Field
- Gaussian Splatting
- Nerual Radiance Field
date: '2026-12-08'
---

## 什么是 Radiance Field

**辐射场（Radiance Field）** 是一种三维场景表示方法。它不仅记录场景的几何形状与颜色，还刻画光线在空间每一点的行为——包括反射、高光，以及随观察视角变化的细微明暗差异。传统三维模型存储的是表面与纹理，而辐射场存储的是场景在所有可能视角下的完整外观，最终得到的虚拟场景从任意方向看去都如同照片般逼真。

辐射场是一个方法类别，或者说是一个具体的模型，而不是某一种具体技术。目前最常用的两类方法分别是：

- **NeRF（Neural Radiance Fields，神经辐射场）**：用神经网络隐式表示场景的辐射与密度分布。
- **3DGS（3D Gaussian Splatting，三维高斯泼溅）**：用显式的三维高斯基元表示场景，在渲染质量与效率上取得了很好的平衡。

此外，还有多种实现沿着不同的技术路径通向同一目标，例如 Plenoxels、SVRaster、Triangle Splatting、Radiant Foam 以及 3D Gaussian Ray Tracing 等。

## Radiance Field 的数学基础

数理基础要追溯到光学原理。首先定义一些物理量：单位时间传递的辐射能量称为**辐射通量**

$$
\Phi=\frac{\mathrm dQ}{\mathrm dt},
\qquad [\Phi]=\mathrm W.
$$

进一步同时考虑面积和方向，得到**辐射亮度**

$$
\boxed{
L(\mathbf x,\boldsymbol\omega)
=
\frac{\mathrm d^2\Phi}
{\mathrm dA\,|\mathbf n\cdot\boldsymbol\omega|\,\mathrm d\omega}
}
$$

其中，$\mathbf x$ 是位置，$\boldsymbol\omega$ 是单位方向，$\mathbf n$ 是面积元的法向，$\mathrm d\omega$ 是以球面度计量的微小立体角。分母中的 $\mathrm dA\,|\mathbf n\cdot\boldsymbol\omega|$ 是垂直于光线方向的投影面积。

辐射场关心每一个空间点处的辐射亮度从不同视角看上去是什么样子，因此辐射亮度可以表示为空间和方向的函数。固定时间并暂时省略波长后，空间位置有三个自由度，单位方向有两个自由度，所以辐射场通常写为一个五维函数

$$
L:\mathbb R^3\times\mathbb S^2\longrightarrow\mathbb R_{\geq 0}.
$$

在重建中，我们并不直接存储五维函数 $L$，而是把它参数化为一个可学习的场 $F_\theta$：光有三原色（红、绿、蓝），并且光在传播过程中会被物体吸收、散射和反射，因此场景在每个位置、每个方向上的行为可以由**密度**与**颜色**两个部分共同刻画：

$$
\boxed{
F_\theta(\mathbf x,\boldsymbol\omega)
=
\left(
\sigma_\theta(\mathbf x),
\mathbf c_\theta(\mathbf x,\boldsymbol\omega)
\right),
\qquad \theta\ \text{为可学习参数}.
}
$$

其中

- $\sigma(\mathbf x)\geq0$ 是体密度，在渲染中起单位长度消光系数的作用，控制光线经过该处时衰减多少。
- $\mathbf c(\mathbf x,\boldsymbol\omega)\in\mathbb R^3$ 是与观察方向有关的 RGB 颜色，控制该处向成像贡献什么颜色。

渲染时，沿射线的辐射亮度 $L$ 正是由这两个量经体渲染积分重建出来的。

对于长度很小的一段 $\Delta s$，其不透明度近似为 $\alpha\approx\sigma\,\Delta s$（本质是透过率指数衰减规律的小量近似，严格推导见附录 A）。

由此，在当前发射—吸收模型下，位置 $s$ 附近的一小段对某一成像像素的贡献为（严格来说还需要进行相机坐标变换）。设从相机中心 $\mathbf o$ 发出、单位方向为 $\boldsymbol\omega$ 的射线为

$$
\mathbf r(s)=\mathbf o+s\boldsymbol\omega,\qquad \|\boldsymbol\omega\|=1,
$$

$T(s)$ 表示从相机到位置 $s$ 的透过率（推导见附录 A），则

$$
\mathrm d\mathbf C
=
\underbrace{T(s)}_{\text{前方路径的透过率}}
\underbrace{\sigma(\mathbf r(s))\,\mathrm ds}_{\text{该段的贡献强度}}
\underbrace{\mathbf c(\mathbf r(s),\boldsymbol\omega)}_{\text{该处颜色}}.
$$

沿射线累加，并计入仍可透过整个场景看到的背景，得到

$$
\boxed{
\mathbf C(\mathbf r)
=
\int_{s_n}^{s_f}
T(s)\sigma(\mathbf r(s))
\mathbf c(\mathbf r(s),\boldsymbol\omega)\,\mathrm ds
+
T(s_f)\mathbf C_{\mathrm{bg}}.
}
$$

其中，$T(s_f)\mathbf C_{\mathrm{bg}}$ 表示从远处传来的背景颜色。这个公式同时考虑了空间和视角的因素，并将颜色、遮挡关系统一到同一个成像模型中。前方高密度区域会降低后方区域的权重，透明区域则允许后方颜色继续贡献（概率解释与重要性采样见附录 B）。

模型本身到这里就结束了，但连续模型进入计算机还需要离散化：沿射线划分有限个区间，第 $i$ 段内的密度与颜色近似为常数 $\sigma_i$、$\mathbf c_i$，长度为 $\Delta_i$。由附录 A 的指数衰减关系，该区间的不透明度为 $\alpha_i=1-e^{-\sigma_i\Delta_i}$，累计透过率为 $T_i=\prod_{j<i}(1-\alpha_j)$，积分于是化为前向 Alpha 合成（Alpha Compositing）：

$$
\boxed{
\mathbf C
\approx
\sum_{i=1}^{N}
\underbrace{T_i\,\alpha_i}_{w_i}\,\mathbf c_i
+
\left[\prod_{i=1}^{N}(1-\alpha_i)\right]\mathbf C_{\mathrm{bg}}.
}
$$

每个权重 $w_i$ 由两部分组成：光线能到达该区间的比例 $T_i$，以及该区间自身贡献的比例 $\alpha_i$。这个求和还有一个关键性质——它对颜色是线性的，因此可以逐项求导

$$
\frac{\partial\mathbf C}{\partial\mathbf c_i}=w_i\,\mathbf I_3,
$$

即权重大的区域获得更直接的颜色监督；被前方完全遮挡时 $T_i$ 接近零，该区域从当前视角几乎得不到监督。这直接决定了重建中多视图观测的作用：让更多空间区域从不同方向获得约束。附录 C 给出一个两层叠加的算例，以及用同一组权重估计深度的做法。

## 从照片恢复辐射场：一个可微逆问题

渲染是“已知场景参数、求图像”的正向过程。当相机内参 $K_k$ 与位姿 $P_k$ 已知时，渲染器把场景参数 $\theta$ 变成一张图像

$$
\widehat{\mathbf I}_k=\mathcal R(\theta;K_k,P_k).
$$

重建要做的恰好相反：给定一组照片 $\mathbf I_k$，寻找能够解释这些观测的参数

$$
\boxed{
\theta^\star
=
\arg\min_\theta
\sum_{k,p}
\left\|
\mathcal R(\theta;K_k,P_k)_p-\mathbf I_k(p)
\right\|_2^2
+
\lambda\,\Omega(\theta),
}
$$

其中 $\Omega(\theta)$ 表示所选的先验或正则约束。原始 NeRF 的核心训练信号就是渲染颜色与观测颜色之间的误差；体渲染对密度和颜色可微，因此可以用链式法则求出梯度并更新参数。又因为颜色项的梯度正是 $w_i\mathbf I_3$，可见性好的区域收敛快，被遮挡区域只能依靠其他视角逐步补上。

需要注意，有限张照片仍可能对应多组产生相近渲染结果的参数：密度与颜色可以相互补偿，“更透明但更亮”的解与“更密但更暗”的解在同一视角下几乎不可区分。因此几何约束、深度信息与表面先验，往往决定最终恢复出的三维结构是否合理。

## 统一的渲染框架：NeRF 与 3DGS

上面这条“参数化 → 体渲染 → 求梯度”的链路并不依赖具体表示。NeRF 用神经网络查询任意位置的密度与颜色，即前面的 $F_\theta(\mathbf x,\boldsymbol\omega)=(\sigma_\theta(\mathbf x),\mathbf c_\theta(\mathbf x,\boldsymbol\omega))$；3DGS 则把场景直接存成一组显式高斯基元。第 $i$ 个高斯的空间核为

$$
G_i(\mathbf x)=
\exp\left[
-\frac12(\mathbf x-\boldsymbol\mu_i)^\top
\boldsymbol\Sigma_i^{-1}
(\mathbf x-\boldsymbol\mu_i)
\right],
$$

中心 $\boldsymbol\mu_i$ 控制位置，协方差 $\boldsymbol\Sigma_i$ 控制椭球的形状与方向；为保证协方差正定，常用参数化

$$
\boldsymbol\Sigma_i
=
\mathbf R_i\operatorname{diag}(s_{i1}^2,s_{i2}^2,s_{i3}^2)\mathbf R_i^\top.
$$

投影到屏幕后，标准 3DGS 用二维高斯覆盖度 $g_i(p)$ 与可学习不透明度 $o_i$ 构造 $\alpha_i(p)=o_i\,g_i(p)$，再按深度顺序计算

$$
\boxed{
\mathbf C(p)
=
\sum_i
\left[\prod_{j<i}(1-\alpha_j(p))\right]
\alpha_i(p)\,\mathbf c_i.
}
$$

它与离散体渲染的形式完全一致：$\alpha_i$ 的来源不同——NeRF 的 $\alpha_i$ 来自射线区间上的密度积分 $1-e^{-\sigma_i\Delta_i}$，3DGS 的 $\alpha_i(p)$ 来自投影高斯核与不透明度的乘积；而 $T_i$ 都是前方各区间 $(1-\alpha_j)$ 的连乘。差别只在于场景如何参数化，参数化方式又决定了各自的几何含义与近似误差：前者是沿射线的连续介质，后者是显式的椭球集合。也正因为共享这一层合成结构，两类方法可以复用同一套可微优化流程。

**整体而言，辐射场的数学基础是光学中的辐射亮度理论：用空间位置与观察方向共同描述光，把场景表示为颜色与密度，再由体渲染积分把二者合成为像素；离散化后得到逐层加权的 Alpha 合成，使其对场景参数可微，从而可以用照片反解场景。NeRF 与 3DGS 的差异在参数化，而不在渲染与优化。这条链条——辐射亮度 → 透过率与体渲染积分 → 离散 Alpha 合成 → 可微优化 → 统一的渲染框架——也是理解后续各类辐射场方法的骨架。**

## 附录 A：透过率与不透明度的指数衰减关系

正文中用到两个关系：透过率随距离指数衰减，以及小段不透明度 $\alpha\approx\sigma\,\Delta s$。这里给出完整推导。

沿射线 $\mathbf r(s)=\mathbf o+s\boldsymbol\omega$（$\boldsymbol\omega$ 为从相机出发沿射线的单位方向；按 NeRF 的惯例，严格光学意义上指向相机的辐射亮度方向为 $-\boldsymbol\omega$）。设 $T(s)$ 为从近端 $s_n$ 到位置 $s$ 的透过率。在微小区间 $\mathrm ds$ 内，光线被吸收或散射后衰减的比例与密度成正比：

$$
T(s+\mathrm ds)\approx T(s)\left[1-\sigma(\mathbf r(s))\,\mathrm ds\right].
$$

整理并取极限，得到一阶微分方程

$$
\frac{\mathrm dT}{\mathrm ds}=-\sigma(\mathbf r(s))\,T(s),
\qquad T(s_n)=1.
$$

解之得

$$
\boxed{
T(s)=\exp\left[-\int_{s_n}^{s}\sigma(\mathbf r(u))\,\mathrm du\right].
}
$$

若一段长度为 $\Delta s$ 的区间内密度恒定，穿过该段的透过率为

$$
T_{\mathrm{seg}}=e^{-\sigma\Delta s},
\qquad
\boxed{\alpha=1-e^{-\sigma\Delta s}}.
$$

例如取 $\sigma=2\ \mathrm{m^{-1}}$、$\Delta s=0.5\ \mathrm m$，则 $\sigma\Delta s=1$，透过率约为 $0.368$，不透明度约为 $0.632$。当 $\sigma\Delta s$ 很小时，对指数函数作一阶展开 $e^{-x}=1-x+O(x^2)$，就回到正文中的近似

$$
\alpha\approx\sigma\,\Delta s.
$$

**结论：** 密度 $\sigma$ 的量纲为长度的倒数，不透明度 $\alpha$ 是无量纲量；$\alpha$ 随 $\sigma\Delta s$ 单调递增并取值于 $[0,1)$。当 $\sigma\Delta s\ll1$ 时线性近似成立，这正是离散化时用小段密度乘长度估计不透明度的依据。

## 附录 B：体渲染积分的概率解释

定义

$$
p(s)=T(s)\,\sigma(\mathbf r(s))\ \ge 0.
$$

由附录 A 的微分方程 $T'(s)=-T(s)\sigma(\mathbf r(s))$ 立得

$$
p(s)=-T'(s),
\qquad
\int_{s_n}^{s_f}p(s)\,\mathrm ds=T(s_n)-T(s_f)=1-T(s_f).
$$

在“光线在某个位置终止”的模型下，$p(s)$ 可以解释为光线在距离 $s$ 处终止的概率密度，剩余概率 $T(s_f)$ 对应光线穿透整个建模区间、到达背景。记归一化的终止密度 $q(s)=p(s)/(1-T(s_f))$，则正文的体渲染积分可以写成期望形式

$$
\mathbf C(\mathbf r)
=
\left(1-T(s_f)\right)\,
\mathbb E_{s\sim q}
\left[\mathbf c(\mathbf r(s),\boldsymbol\omega)\right]
+
T(s_f)\,\mathbf C_{\mathrm{bg}},
$$

即像素颜色是终止位置颜色的加权期望，权重由该位置之前累计的遮挡决定。场景不透明时 $T(s_f)\to0$，上式退化为纯粹的期望。

**结论：** 体渲染积分等价于对终止位置的颜色取期望；高密度区域对应的 $p(s)$ 大、颜色监督直接，被遮挡区域对应 $p(s)$ 小、监督弱。按 $p(s)$ 采样（分层采样、重要性采样）可以用更少的采样点逼近积分，这正是各类采样加速方法的出发点。

## 附录 C：Alpha 合成的一个算例与深度估计

正文中的前向 Alpha 合成把“光线能到达该区间的比例” $T_i$ 与“该区间自身贡献的比例” $\alpha_i$ 相乘，得到每个区间对像素的权重 $w_i=T_i\alpha_i$。这里用两层叠加说明权重的计算，并给出由同一组权重估计深度的方法。

例如前方有一个不透明度为 $0.5$ 的红色层，后方有一个不透明度为 $0.8$ 的蓝色层：

| 成分 | 最终权重 |
|---|---:|
| 红色层 | $0.5$ |
| 蓝色层 | $(1-0.5)\times0.8=0.4$ |
| 背景 | $(1-0.5)\times(1-0.8)=0.1$ |

若背景为黑色，则输出为

$$
\mathbf C=0.5\,(1,0,0)+0.4\,(0,0,1)=(0.5,0,0.4).
$$

同一组权重还可以估计深度，即“光线在建模区间内终止”条件下的平均距离（$s_i$ 为第 $i$ 段的位置）：

$$
\boxed{
D=\frac{\sum_i w_i s_i}{\sum_i w_i},
\qquad \sum_i w_i>0.
}
$$

**结论：** 归一化权重 $w_i/\sum_j w_j$ 构成沿射线的离散分布：颜色是该分布下颜色的期望，深度是同一分布下距离的期望。这里有两点需要注意：权重之和一般小于 $1$，剩余部分对应背景；深度只反映当前视角下的“可见表面”，并不能直接当作场景的真实几何，这正是各类方法需要额外深度或表面先验的原因。

## 参考资料

专门分享重建技术的网站：https://radiancefields.com/what-is-a-radiance-field