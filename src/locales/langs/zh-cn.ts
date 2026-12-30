const local: App.I18n.Schema = {
  system: {
    title: '语义引力',
    updateTitle: '系统版本更新通知',
    updateContent: '检测到系统有新版本发布，是否立即刷新页面？',
    updateConfirm: '立即刷新',
    updateCancel: '稍后再说'
  },
  common: {
    action: '操作',
    add: '新增',
    addSuccess: '添加成功',
    back: '返回',
    backToHome: '返回首页',
    batchDelete: '批量删除',
    cancel: '取消',
    close: '关闭',
    check: '勾选',
    selectAll: '全选',
    expandColumn: '展开列',
    columnSetting: '列设置',
    config: '配置',
    confirm: '确认',
    delete: '删除',
    deleteSuccess: '删除成功',
    confirmDelete: '确认删除吗？',
    edit: '编辑',
    warning: '警告',
    error: '错误',
    index: '序号',
    keywordSearch: '请输入关键词搜索',
    logout: '退出登录',
    logoutConfirm: '确认退出登录吗？',
    lookForward: '敬请期待',
    modify: '修改',
    modifySuccess: '修改成功',
    noData: '无数据',
    operate: '操作',
    pleaseCheckValue: '请检查输入的值是否合法',
    refresh: '刷新',
    reset: '重置',
    search: '搜索',
    switch: '切换',
    tip: '提示',
    trigger: '触发',
    update: '更新',
    updateSuccess: '更新成功',
    userCenter: '个人中心',
    yesOrNo: {
      yes: '是',
      no: '否'
    }
  },
  request: {
    logout: '请求失败后登出用户',
    logoutMsg: '用户状态失效，请重新登录',
    logoutWithModal: '请求失败后弹出模态框再登出用户',
    logoutWithModalMsg: '用户状态失效，请重新登录',
    refreshToken: '请求的token已过期，刷新token',
    tokenExpired: 'token已过期'
  },
  theme: {
    themeDrawerTitle: '主题配置',
    tabs: {
      appearance: '外观',
      layout: '布局',
      general: '通用',
      preset: '预设'
    },
    appearance: {
      themeSchema: {
        title: '主题模式',
        light: '亮色模式',
        dark: '暗黑模式',
        auto: '跟随系统'
      },
      grayscale: '灰色模式',
      colourWeakness: '色弱模式',
      themeColor: {
        title: '主题颜色',
        primary: '主色',
        info: '信息色',
        success: '成功色',
        warning: '警告色',
        error: '错误色',
        followPrimary: '跟随主色'
      },
      themeRadius: {
        title: '主题圆角'
      },
      recommendColor: '应用推荐算法的颜色',
      recommendColorDesc: '推荐颜色的算法参照',
      preset: {
        title: '主题预设',
        apply: '应用',
        applySuccess: '预设应用成功',
        default: {
          name: '默认预设',
          desc: 'Soybean 默认主题预设'
        },
        dark: {
          name: '暗色预设',
          desc: '适用于夜间使用的暗色主题预设'
        },
        compact: {
          name: '紧凑型',
          desc: '适用于小屏幕的紧凑布局预设'
        },
        azir: {
          name: 'Azir的预设',
          desc: '是 Azir 比较喜欢的莫兰迪色系冷淡风'
        }
      }
    },
    layout: {
      layoutMode: {
        title: '布局模式',
        vertical: '左侧菜单模式',
        'vertical-mix': '左侧菜单混合模式',
        'vertical-hybrid-header-first': '左侧混合-顶部优先',
        horizontal: '顶部菜单模式',
        'top-hybrid-sidebar-first': '顶部混合-侧边优先',
        'top-hybrid-header-first': '顶部混合-顶部优先',
        vertical_detail: '左侧菜单布局，菜单在左，内容在右。',
        'vertical-mix_detail': '左侧双菜单布局，一级菜单在左侧深色区域，二级菜单在左侧浅色区域。',
        'vertical-hybrid-header-first_detail':
          '左侧混合布局，一级菜单在顶部，二级菜单在左侧深色区域，三级菜单在左侧浅色区域。',
        horizontal_detail: '顶部菜单布局，菜单在顶部，内容在下方。',
        'top-hybrid-sidebar-first_detail': '顶部混合布局，一级菜单在左侧，二级菜单在顶部。',
        'top-hybrid-header-first_detail': '顶部混合布局，一级菜单在顶部，二级菜单在左侧。'
      },
      tab: {
        title: '标签栏设置',
        visible: '显示标签栏',
        cache: '标签栏信息缓存',
        cacheTip: '离开页面后仍然保留标签栏信息',
        height: '标签栏高度',
        mode: {
          title: '标签栏风格',
          slider: '滑块风格',
          chrome: '谷歌风格',
          button: '按钮风格'
        },
        closeByMiddleClick: '鼠标中键关闭标签页',
        closeByMiddleClickTip: '启用后可以使用鼠标中键点击标签页进行关闭'
      },
      header: {
        title: '头部设置',
        height: '头部高度',
        breadcrumb: {
          visible: '显示面包屑',
          showIcon: '显示面包屑图标'
        }
      },
      sider: {
        title: '侧边栏设置',
        inverted: '深色侧边栏',
        width: '侧边栏宽度',
        collapsedWidth: '侧边栏折叠宽度',
        mixWidth: '混合布局侧边栏宽度',
        mixCollapsedWidth: '混合布局侧边栏折叠宽度',
        mixChildMenuWidth: '混合布局子菜单宽度',
        autoSelectFirstMenu: '自动选择第一个子菜单',
        autoSelectFirstMenuTip: '点击一级菜单时，自动选择并导航到第一个子菜单的最深层级'
      },
      footer: {
        title: '底部设置',
        visible: '显示底部',
        fixed: '固定底部',
        height: '底部高度',
        right: '底部居右'
      },
      content: {
        title: '内容区域设置',
        scrollMode: {
          title: '滚动模式',
          tip: '主题滚动仅 main 部分滚动，外层滚动可携带头部底部一起滚动',
          wrapper: '外层滚动',
          content: '主体滚动'
        },
        page: {
          animate: '页面切换动画',
          mode: {
            title: '页面切换动画类型',
            'fade-slide': '滑动',
            fade: '淡入淡出',
            'fade-bottom': '底部消退',
            'fade-scale': '缩放消退',
            'zoom-fade': '渐变',
            'zoom-out': '闪现',
            none: '无'
          }
        },
        fixedHeaderAndTab: '固定头部和标签栏'
      }
    },
    general: {
      title: '通用设置',
      watermark: {
        title: '水印设置',
        visible: '显示全屏水印',
        text: '自定义水印文本',
        enableUserName: '启用用户名水印',
        enableTime: '显示当前时间',
        timeFormat: '时间格式'
      },
      multilingual: {
        title: '多语言设置',
        visible: '显示多语言按钮'
      },
      globalSearch: {
        title: '全局搜索设置',
        visible: '显示全局搜索按钮'
      }
    },
    configOperation: {
      copyConfig: '复制配置',
      copySuccessMsg: '复制成功，请替换 src/theme/settings.ts 中的变量 themeSettings',
      resetConfig: '重置配置',
      resetSuccessMsg: '重置成功'
    }
  },
  route: {
    login: '登录',
    403: '无权限',
    404: '页面不存在',
    500: '服务器错误',
    'iframe-page': '外链页面',
    workbench: '工作台',
    manage: '系统管理',
    manage_user: '用户管理',
    manage_role: '角色管理',
    manage_menu: '菜单管理',
    app: '应用管理',
    app_list: '应用',
    payment: '支付管理',
    payment_stats: '统计概览',
    payment_order: '支付订单',
    payment_refund: '退款订单',
    payment_channel: '通道交互',
    payment_channel_log: '通道交互日志',
    payment_operation: '订单操作记录',
    account: '平台账号',
    account_list: '账号列表',
    aiplatform: 'AI 平台',
    aiplatform_operation: '业务运营',
    aiplatform_finance: '资金与成本',
    aiplatform_content: '内容与知识',
    aiplatform_config: '平台配置',
    aiplatform_observability: '观测与治理',
    aiplatform_order: '订单管理',
    aiplatform_project: '项目管理',
    aiplatform_workspace: '沙箱管理',
    aiplatform_cost: '成本中心',
    aiplatform_price: '单价表',
    aiplatform_price_entry: '单价表',
    aiplatform_material: '知识素材',
    aiplatform_skill: '技能管理',
    aiplatform_agent: '智能体',
    aiplatform_agent_config: '智能体配置',
    aiplatform_capability: '能力',
    aiplatform_capability_config: '能力配置',
    aiplatform_contract: '合同管理',
    aiplatform_model: '模型',
    aiplatform_provider: '供应商账号',
    aiplatform_provider_account: '供应商账号',
    aiplatform_model_config: '模型配置',
    aiplatform_sediment: '沉淀',
    aiplatform_sediment_draft: '数据标注',
    aiplatform_resource: '资源面',
    aiplatform_knowledge: '知识观测',
    aiplatform_run: '生成过程',
    aiplatform_run_records: '生成过程统计',
    aiplatform_safety: '审核',
    aiplatform_safety_record: '审核计数',
    aiplatform_user: '用户',
    aiplatform_billing: '余额与流水'
  },
  page: {
    login: {
      common: {
        loginOrRegister: '登录 / 注册',
        userNamePlaceholder: '请输入用户名',
        phonePlaceholder: '请输入手机号',
        codePlaceholder: '请输入验证码',
        passwordPlaceholder: '请输入密码',
        confirmPasswordPlaceholder: '请再次输入密码',
        codeLogin: '验证码登录',
        confirm: '确定',
        back: '返回',
        validateSuccess: '验证成功',
        loginSuccess: '登录成功',
        welcomeBack: '欢迎回来，{userName} ！'
      },
      pwdLogin: {
        title: '密码登录',
        rememberMe: '记住我',
        forgetPassword: '忘记密码？',
        register: '注册账号',
        otherAccountLogin: '其他账号登录',
        otherLoginMode: '其他登录方式',
        superAdmin: '超级管理员',
        admin: '管理员',
        user: '普通用户'
      },
      codeLogin: {
        title: '验证码登录',
        getCode: '获取验证码',
        reGetCode: '{time}秒后重新获取',
        sendCodeSuccess: '验证码发送成功',
        imageCodePlaceholder: '请输入图片验证码'
      },
      register: {
        title: '注册账号',
        agreement: '我已经仔细阅读并接受',
        protocol: '《用户协议》',
        policy: '《隐私权政策》'
      },
      resetPwd: {
        title: '重置密码'
      },
      bindWeChat: {
        title: '绑定微信'
      }
    },
    workbench: {
      title: '工作台',
      generatedAt: '数据生成于',
      loadError: '工作台数据加载失败',
      entry: '查看全部',
      empty: '暂无待办',
      degradedTitle: '来源不可用，已降级',
      quick: {
        title: '快捷入口',
        user: '平台用户',
        project: '项目',
        billing: '余额与流水',
        order: '订单',
        contract: '合同',
        providerAccount: '供应商账号',
        resource: '资源面'
      },
      error: {
        httpStatus: 'HTTP 状态',
        code: '业务码',
        message: '消息'
      },
      block: {
        pendingPaymentVouchers: '待核验付款凭证',
        pendingSedimentDrafts: '待审核数据标注',
        providerBalanceAlerts: '供应商余额告警',
        resourceAnomalies: '资源异常',
        keepRunningStartingProjects: '保持运行启动中项目',
        inProgressContractsOrders: '处理中合同 / 订单',
        contracts: '处理中合同',
        orders: '处理中订单'
      },
      resource: {
        unsampled: '未采样',
        sampledAt: '采样时刻',
        orphanContainer: '无主容器',
        orphanVolume: '无主卷',
        lostWorkspace: '在册失联'
      },
      field: {
        project: '项目',
        owner: '归属',
        status: '状态',
        containerStatus: '容器状态',
        contractNo: '合同号',
        orderId: '订单号',
        amount: '金额',
        payable: '待付',
        nodeName: '节点',
        submittedAt: '提交时间',
        createdAt: '创建时间',
        balance: '余额',
        threshold: '阈值',
        checkedAt: '查询时间',
        low: '低余额',
        red: '标红'
      }
    },
    manage: {
      common: {
        status: {
          enable: '启用',
          disable: '禁用'
        },
        enableSuccess: '已启用',
        disableSuccess: '已禁用',
        batchDeleteSuccess: '已删除 {count} 项',
        batchDeletePartial: '{success} 项成功、{fail} 项失败'
      },
      role: {
        title: '角色列表',
        roleName: '角色名称',
        roleCode: '角色编码',
        roleStatus: '角色状态',
        roleDesc: '角色描述',
        menuAuth: '菜单权限',
        buttonAuth: '按钮权限',
        order: '排序',
        keyword: '关键词',
        assignMenu: '分配菜单',
        assignPermission: '分配权限',
        superAdminCodeLocked: '超管编码不可修改',
        roleNameLengthRule: '名称长度不能超过 50',
        roleCodeRule: '编码须以字母开头，仅含字母、数字、下划线（≤50）',
        defaultHome: '默认首页',
        homePlaceholder: '选择落地页 route name（选填）',
        noMenuToAssign: '暂无可分配菜单',
        form: {
          roleName: '请输入角色名称',
          roleCode: '请输入角色编码',
          roleStatus: '请选择角色状态',
          roleDesc: '请输入描述',
          order: '数字越小越靠前',
          keyword: '名称/编码/描述'
        },
        addRole: '新增角色',
        editRole: '编辑角色'
      },
      user: {
        title: '用户列表',
        userName: '用户名',
        userGender: '性别',
        nickName: '昵称',
        userPhone: '手机号',
        userEmail: '邮箱',
        userStatus: '用户状态',
        userRole: '用户角色',
        password: '密码',
        createdAt: '创建时间',
        keyword: '关键词',
        resetPwd: '重置密码',
        assignRole: '分配角色',
        userNameRule: '4-20 位字母、数字或下划线',
        pwdRule: '8-20 位、须含字母+数字',
        noRoleToAssign: '暂无可分配角色',
        newPassword: '新密码',
        confirmPassword: '确认新密码',
        form: {
          userName: '请输入用户名',
          userGender: '请选择性别',
          nickName: '请输入昵称',
          userPhone: '请输入手机号',
          userEmail: '请输入邮箱',
          userStatus: '请选择状态',
          userRole: '请选择用户角色',
          password: '8-20 位、须含字母+数字',
          keyword: '用户名/昵称',
          confirmPassword: '请再次输入新密码'
        },
        addUser: '新增用户',
        editUser: '编辑用户',
        gender: {
          male: '男',
          female: '女'
        }
      },
      menu: {
        home: '首页',
        title: '菜单列表',
        id: 'ID',
        parentId: '父级菜单ID',
        menuType: '菜单类型',
        menuName: '菜单名称',
        routeName: '路由名称',
        routePath: '路由路径',
        pathParam: '路径参数',
        layout: '布局',
        page: '页面组件',
        i18nKey: '国际化key',
        icon: '图标',
        localIcon: '本地图标',
        iconTypeTitle: '图标类型',
        order: '排序',
        constant: '常量路由',
        keepAlive: '缓存路由',
        href: '外链',
        hideInMenu: '隐藏菜单',
        activeMenu: '高亮的菜单',
        multiTab: '支持多页签',
        fixedIndexInTab: '固定在页签中的序号',
        query: '路由参数',
        button: '按钮',
        buttonCode: '按钮编码',
        buttonDesc: '按钮描述',
        menuStatus: '菜单状态',
        routePathAuto: '由路由名称自动生成',
        i18nKeyAuto: '由路由名称自动生成',
        form: {
          home: '请选择首页',
          menuType: '请选择菜单类型',
          menuName: '请输入菜单名称',
          routeName: '请输入路由名称',
          routePath: '请输入路由路径',
          pathParam: '请输入路径参数',
          page: '请选择页面组件',
          layout: '请选择布局组件',
          i18nKey: '请输入国际化key',
          icon: '请输入图标',
          localIcon: '请选择本地图标',
          order: '请输入排序',
          keepAlive: '请选择是否缓存路由',
          href: '请输入外链',
          hideInMenu: '请选择是否隐藏菜单',
          activeMenu: '请选择高亮的菜单的路由名称',
          multiTab: '请选择是否支持多标签',
          fixedInTab: '请选择是否固定在页签中',
          fixedIndexInTab: '请输入固定在页签中的序号',
          queryKey: '请输入路由参数Key',
          queryValue: '请输入路由参数Value',
          button: '请选择是否按钮',
          buttonCode: '请输入按钮编码',
          buttonDesc: '请输入按钮描述',
          menuStatus: '请选择菜单状态'
        },
        addMenu: '新增菜单',
        editMenu: '编辑菜单',
        addChildMenu: '新增子菜单',
        updateSuccess: '更新成功，刷新页面后导航生效',
        addSuccess: '新增成功，刷新页面后导航生效',
        type: {
          directory: '目录',
          menu: '菜单'
        },
        iconType: {
          iconify: 'iconify图标',
          local: '本地图标'
        }
      },
      app: {
        title: '应用列表',
        appCode: '应用编码',
        appName: '应用名称',
        description: '描述',
        status: '状态',
        createdAt: '创建时间',
        updatedAt: '更新时间',
        keyword: '关键词',
        detail: '详情',
        createApp: '创建应用',
        deleteApp: '删除应用',
        apiKey: 'API Key',
        apiSecret: 'API Secret',
        ssoClient: 'SSO Client',
        clientId: 'Client ID',
        redirectUris: '回调地址',
        postLogoutRedirectUris: '登出回跳地址',
        scopes: '授权范围',
        grants: '授权类型',
        ssoConfig: 'SSO 配置',
        saveSsoConfig: '保存配置',
        uriRequired: '回调地址与登出回跳地址均不能为空',
        uriPlaceholder: '请输入完整 URI',
        notGenerated: '未生成',
        generateSecret: '生成 Secret',
        resetSecret: '重置 Secret',
        provisionSso: '开通 SSO',
        resetSsoSecret: '重置密钥',
        ssoNotProvisioned: 'SSO 未开通',
        ssoNotProvisionedHint: '开通后将生成终身稳定的 Client ID，并一次性展示 Client Secret。',
        save: '保存',
        basicInfo: '基本信息',
        secretModal: {
          title: '密钥已生成',
          description: '以下密钥仅展示一次，请立即复制并妥善保存'
        },
        resetSecretConfirm: {
          title: '重置 API Secret',
          content: '此操作会使原有密钥立即失效，使用旧密钥的调用将全部失败。确定继续吗？'
        },
        resetSsoSecretConfirm: {
          title: '重置密钥',
          content: '此操作会使原有 client_secret 立即失效，使用旧密钥的接入将全部失败。Client ID 保持不变。确定继续吗？'
        },
        ssoEnableSuccess: 'SSO 已启用',
        ssoDisableSuccess: 'SSO 已禁用',
        appCodeRule: '4-64位小写字母、数字或连字符',
        appNameLengthRule: '名称长度不能超过 128',
        appDescriptionLengthRule: '描述长度不能超过 512',
        copy: '复制',
        copySuccess: '已复制',
        masked: '已生成（脱敏）',
        form: {
          appCode: '请输入应用编码',
          appName: '请输入应用名称',
          description: '请输入描述',
          keyword: '应用名称/编码'
        }
      },
      permission: {
        module: {
          user: '用户',
          role: '角色',
          menu: '菜单',
          permission: '权限'
        },
        noPermissionToAssign: '暂无可分配权限'
      }
    },
    payment: {
      stats: {
        refresh: '刷新',
        states: {
          loadFailed: '加载失败',
          noData: '暂无数据'
        },
        overview: {
          title: '支付总览',
          paymentCount: '支付笔数',
          paymentAmount: '支付金额',
          refundCount: '退款笔数',
          refundAmount: '退款金额',
          successRate: '支付成功率',
          netAmount: '净额'
        },
        statusDistribution: {
          title: '订单状态分布',
          paymentStatus: '支付状态',
          refundStatus: '退款状态',
          refundBacklog: '退款待审核积压',
          backlogCount: '笔',
          backlogAmount: '积压金额'
        },
        gatewayHealth: {
          title: '通道健康',
          bankInterface: '银行接口',
          totalCount: '调用次数',
          successCount: '成功次数',
          successRate: '成功率',
          avgExecutionTimeMs: '平均耗时（ms）',
          returnCodes: '返回码分布'
        },
        operationsAudit: {
          title: '审核统计',
          totalAudits: '审核总笔数',
          auditCount: '审核笔数',
          approvedCount: '通过笔数',
          rejectedCount: '拒绝笔数',
          approvalRate: '通过率',
          avgDuration: '平均审核时长（分钟）',
          auditor: '审核人'
        },
        byBusinessSystem: {
          title: '按业务系统',
          paymentCount: '支付笔数',
          refundCount: '退款笔数'
        },
        byChannel: {
          title: '按通道',
          byPayMode: '按支付方式',
          byAccessType: '按接入类型',
          paymentCount: '支付笔数'
        },
        anomalies: {
          title: '异常监控',
          longPending: '长时滞留待支付',
          longRefunding: '长时滞留退款中',
          recentFailure: '近期失败',
          count: '笔',
          healthy: '暂无异常'
        },
        operationsActivity: {
          title: '操作员活动'
        }
      },
      order: {
        title: '支付订单',
        paymentOrderNo: '支付订单号',
        businessOrderNo: '业务订单号',
        businessSystemName: '业务系统',
        status: '状态',
        amount: '金额',
        amountRange: '金额区间',
        amountMin: '最低（元）',
        amountMax: '最高（元）',
        payMode: '支付方式',
        accessType: '接入类型',
        paymentChannel: '支付通道',
        paidAt: '支付时间',
        createdAt: '创建时间',
        moreFilters: '更多筛选',
        detail: '详情',
        basicInfo: '基本信息',
        lifecycle: '生命周期',
        resendNotification: '通知重发',
        resendConfirm: {
          title: '通知重发确认',
          content: '将向业务系统补发该订单的支付结果通知（仅补发投递，不改变订单状态）。是否继续？'
        },
        resendSuccess: '通知重发已提交',
        form: {
          paymentOrderNo: '请输入支付订单号',
          businessOrderNo: '请输入业务订单号',
          businessSystemName: '请输入业务系统名',
          status: '请选择状态',
          payMode: '请选择支付方式',
          accessType: '请选择接入类型',
          paymentChannel: '请选择支付通道',
          createdAt: '请选择创建时间范围',
          paidAt: '请选择支付时间范围'
        }
      },
      refund: {
        title: '退款订单',
        refundOrderNo: '退款订单号',
        paymentOrderNo: '支付订单号',
        businessOrderNo: '业务订单号',
        businessSystemName: '业务系统',
        status: '状态',
        refundAmount: '退款金额',
        refundAmountRange: '退款金额区间',
        refundAmountMin: '最低（元）',
        refundAmountMax: '最高（元）',
        auditType: '审核类型',
        auditor: '审核人',
        auditorId: '审核人 ID',
        createdAt: '创建时间',
        moreFilters: '更多筛选',
        detail: '详情',
        basicInfo: '基本信息',
        lifecycle: '生命周期',
        resendNotification: '通知重发',
        resendConfirm: {
          title: '通知重发确认',
          content: '将向业务系统补发该退款单的结果通知（仅补发投递，不改变订单状态）。是否继续？'
        },
        resendSuccess: '通知重发已提交',
        audit: '审核',
        auditTitle: '退款审核',
        auditDecision: '审核结果',
        auditApprove: '通过（同意退款）',
        auditReject: '拒绝',
        auditReason: '审核备注',
        auditReasonPlaceholder: '请输入审核备注（拒绝时必填）',
        auditReasonRequired: '拒绝时审核备注必填',
        auditReasonMax: '审核备注长度不能超过 512',
        auditSuccess: '退款审核已提交',
        form: {
          refundOrderNo: '请输入退款订单号',
          paymentOrderNo: '请输入支付订单号',
          businessOrderNo: '请输入业务订单号',
          businessSystemName: '请输入业务系统名',
          status: '请选择状态',
          auditType: '请选择审核类型',
          auditorId: '请输入审核人 ID',
          createdAt: '请选择创建时间范围'
        }
      },
      channelLog: {
        title: '通道交互日志',
        paymentOrderNo: '支付订单号',
        refundOrderNo: '退款订单号',
        logType: '日志类型',
        httpStatus: 'HTTP 状态',
        errorMessage: '错误信息',
        success: '结果',
        createdAt: '创建时间',
        moreFilters: '更多筛选',
        form: {
          paymentOrderNo: '请输入支付订单号',
          refundOrderNo: '请输入退款订单号',
          logType: '请选择日志类型',
          bankInterface: '请输入银行接口',
          success: '请选择结果',
          returnCode: '请输入返回码',
          createdAt: '请选择创建时间范围'
        }
      },
      operation: {
        title: '订单操作记录',
        targetType: '目标类型',
        targetNo: '目标单号',
        operation: '操作类型',
        operatorSystem: '来源系统',
        result: '结果',
        createdAt: '创建时间',
        moreFilters: '更多筛选',
        form: {
          targetType: '请选择目标类型',
          targetNo: '请输入目标单号',
          operation: '请选择操作类型',
          operatorId: '请输入操作人 ID',
          operatorSystem: '请输入来源系统',
          result: '请输入结果',
          createdAt: '请选择创建时间范围'
        }
      },
      enum: {
        paymentStatus: {
          pending: '待支付',
          paid: '已支付',
          failed: '支付失败',
          cancelled: '已取消',
          expired: '已过期'
        },
        payMode: {
          wechat: '微信',
          alipay: '支付宝',
          unionpay: '云闪付'
        },
        accessType: {
          app: 'APP',
          wechatOa: '微信公众号',
          alipayLife: '支付宝生活号',
          miniProgram: '小程序'
        },
        paymentChannel: {
          icbc: '工商银行'
        },
        refundStatus: {
          pending: '待审核',
          rejected: '已拒绝',
          approved: '已批准',
          refunding: '退款中',
          success: '退款成功',
          failed: '退款失败'
        },
        auditType: {
          auto: '免审',
          manual: '人工审核'
        },
        logType: {
          paymentRequest: '支付请求',
          paymentQuery: '支付查询',
          paymentCancel: '支付取消',
          refundRequest: '退款请求',
          refundQuery: '退款查询',
          paymentCallback: '支付回调'
        },
        operationType: {
          auditApprove: '审核通过',
          auditReject: '审核拒绝',
          notifyResend: '通知重发'
        },
        operationTargetType: {
          payment: '支付订单',
          refund: '退款订单'
        }
      },
      lifecycle: {
        success: '成功',
        fail: '失败',
        unknown: '未知',
        executionTime: '耗时',
        returnCode: '返回码',
        returnMsg: '返回消息',
        bankInterface: '银行接口',
        operator: '操作人',
        remark: '备注',
        performer: '执行方',
        detail: '说明',
        noEvents: '暂无生命周期事件'
      }
    },
    account: {
      title: '平台账号列表',
      detailTitle: '账号详情',
      userId: '用户 ID',
      nickname: '昵称',
      email: '邮箱',
      phone: '手机号',
      status: '状态',
      locked: '锁定',
      detail: '查看',
      more: '操作',
      form: {
        email: '邮箱（模糊）',
        phone: '手机号（模糊）',
        userId: '用户 ID（精确）',
        status: '状态',
        locked: '锁定',
        createdRange: '注册时间'
      },
      statusEnum: {
        active: '正常',
        disabled: '已封号',
        locked: '已锁定',
        unlocked: '未锁定'
      },
      banner: {
        active: '正常',
        locked: '正常 · 系统锁定',
        disabled: '已封号',
        disabledLocked: '已封号 · 系统锁定'
      },
      action: {
        disable: '封号',
        activate: '解封',
        unlock: '解除系统锁定',
        revoke: '强制下线'
      },
      confirm: {
        target: '账号 {name}（{userId}）',
        activate: '解封该账号？',
        unlock: '解除该账号的系统锁定？',
        revoke: '强制下线该账号的全部会话？'
      },
      disableModal: {
        title: '封号',
        tip: '账号 {name} 将被封禁，全部会话立即失效。',
        reasonPlaceholder: '封号原因（必填）',
        confirm: '确认封号'
      },
      success: {
        disabled: '已封号——全部会话已失效',
        activated: '已解封——用户需重新登录',
        unlocked: '已解除系统锁定',
        revoked: '已强制下线'
      }
    },
    aiplatform: {
      billing: {
        title: '余额与流水',
        noPermission: '当前账号无权查看余额与流水（缺少 admin:aiplatform:billing:read 权限）',
        tab: {
          pools: '余额池',
          actions: '操作记录',
          params: '计费参数'
        },
        pools: {
          filterTitle: '余额池筛选',
          listTitle: '余额池',
          kind: '池类型',
          kindAccount: '账户池',
          kindProject: '项目池',
          keyword: '关键词',
          keywordPlaceholder: '显示名 / 登录标识 / 项目名',
          poolId: '池 ID',
          account: '账户',
          project: '项目',
          balance: '余额（元）',
          currency: '币种',
          operate: '操作',
          viewEntries: '查看流水',
          empty: '暂无余额池'
        },
        entries: {
          title: '流水明细',
          poolId: '池 ID',
          balance: '池余额',
          kindFilter: '类型',
          kindPlaceholder: '全部类型',
          kindIn: '入账',
          kindDeduct: '扣减',
          kindAdjust: '调整',
          createdAt: '时间',
          kindName: '类型',
          sourceName: '来源',
          amount: '金额',
          balanceAfter: '变动后余额',
          account: '账户',
          project: '项目',
          note: '备注',
          operator: '操作者',
          empty: '暂无流水'
        },
        actions: {
          filterTitle: '操作记录筛选',
          listTitle: '操作记录',
          actionType: '操作类型',
          actionTypePlaceholder: '全部操作类型',
          typeGrant: '赠送',
          typeManualTopup: '手动充值',
          typeAdjust: '余额调整',
          typeDeductionSource: '扣减源调整',
          createdAt: '时间',
          actionTypeName: '操作类型',
          account: '账户',
          project: '项目',
          amount: '金额',
          balanceBefore: '变动前余额',
          balanceAfter: '变动后余额',
          detail: '明细',
          operator: '操作者',
          empty: '暂无操作记录'
        },
        params: {
          title: '计费参数',
          listTitle: '计费参数',
          edit: '修改参数',
          paramKey: '参数键',
          paramValue: '参数值',
          operator: '最近操作者',
          updatedAt: '更新时间',
          empty: '暂无计费参数',
          modalTitle: '确认修改计费参数',
          modalTip: '高风险操作：修改计费参数立即对全平台生效，请核对参数项与新值。',
          paramKeyLabel: '参数项',
          paramKeyPlaceholder: '请选择参数项',
          paramValueLabel: '新参数值',
          paramValuePlaceholder: '请输入正数（无量纲）',
          currentValue: '当前值',
          reason: '修改原因',
          reasonPlaceholder: '必填，说明本次调整原因',
          confirm: '确认修改',
          success: '计费参数修改成功'
        }
      },
      user: {
        title: '平台用户',
        listTitle: '平台用户',
        detailTitle: '用户详情',
        back: '返回用户列表',
        noPermission: '当前账号无权查看平台用户（缺少 admin:aiplatform:user:read 权限）',
        loadErrorTitle: '用户详情加载失败',
        keyword: '关键词',
        keywordPlaceholder: '显示名 / 登录标识',
        displayName: '显示名',
        loginIdentifiers: '登录标识',
        accountId: '账户 ID',
        createdAt: '注册时间',
        balance: '余额（元）',
        projectCount: '名下项目数',
        activeProjectCount: '进行中项目数',
        archivedProjectCount: '已归档项目数',
        language: '语言偏好',
        detail: '详情',
        empty: '暂无平台用户',
        provider: {
          oidc: 'OIDC',
          email: '邮箱',
          phone: '手机号'
        },
        tab: {
          overview: '概览',
          billing: '余额与流水',
          actions: '操作记录',
          projects: '名下项目'
        },
        entries: {
          createdAt: '时间',
          kindName: '类型',
          sourceName: '来源',
          amount: '金额',
          balanceAfter: '变动后余额',
          projectName: '项目',
          note: '备注',
          operator: '操作者',
          empty: '暂无流水'
        },
        actions: {
          createdAt: '时间',
          actionTypeName: '操作类型',
          amount: '金额',
          balanceBefore: '变动前余额',
          balanceAfter: '变动后余额',
          detail: '明细',
          operator: '操作者',
          empty: '暂无操作记录',
          detailReason: '原因',
          detailReceivedAmount: '实到金额',
          detailReceivedAt: '到账时间',
          detailEvidence: '依据'
        },
        projects: {
          empty: '暂无项目'
        },
        action: {
          grant: '赠送',
          manualTopup: '手动充值',
          adjust: '余额调整'
        },
        receipt: {
          title: '最近一次操作回执',
          actionId: '动作 ID',
          actionType: '动作类型',
          entryId: '流水 ID',
          poolId: '池 ID',
          balanceAfter: '动作后余额'
        },
        modal: {
          grantTitle: '确认赠送',
          grantTip: '高风险操作：赠送将直接入账用户账户池，提交后立即生效，请核对金额与备注。',
          grantAmount: '赠送金额（元）',
          grantAmountPlaceholder: '请输入正数金额（最多两位小数）',
          grantNotePlaceholder: '必填，如新用户体验金用途',
          manualTopupTitle: '确认手动充值录入',
          manualTopupTip: '高风险操作：手动充值将直接入账用户账户池，请核对实到金额、到账时间与依据。',
          receivedAmount: '实到金额（元）',
          receivedAmountPlaceholder: '请输入正数金额（最多两位小数）',
          receivedAt: '到账时间',
          evidence: '入账依据',
          evidencePlaceholder: '必填，如银行回单号、转账备注等',
          manualTopupNote: '备注/原因',
          manualTopupNotePlaceholder: '必填，如转账用途说明',
          adjustTitle: '确认余额调整',
          adjustTip: '高风险操作：余额调整将直接变更用户账户池余额（可为负），请核对带符号金额与原因。',
          delta: '调整金额（元）',
          deltaPlaceholder: '带正负号非零：正数补入/返还，负数追回',
          reason: '调整原因',
          reasonPlaceholder: '必填，随流水与动作留痕落档',
          note: '备注',
          confirmGrant: '确认赠送',
          confirmManualTopup: '确认录入',
          confirmAdjust: '确认调整'
        },
        success: {
          grant: '赠送成功',
          manualTopup: '手动充值录入成功',
          adjust: '余额调整成功'
        }
      },
      order: {
        title: '订单管理',
        detailTitle: '订单详情',
        back: '返回订单列表',
        noPermission: '当前账号无权查看订单（缺少 admin:aiplatform:order:read 权限）',
        loadErrorTitle: '订单详情加载失败',
        orderId: '订单号',
        projectId: '项目 ID',
        projectName: '项目',
        owner: '归属账号',
        ownerAccountId: '归属账号',
        ownerGuest: '访客',
        status: '状态',
        deliverableType: '类型',
        amount: '金额',
        createdAt: '创建时间',
        quotedAt: '报价时间',
        detail: '详情',
        more: '操作',
        form: {
          status: '状态（可多选）',
          createdRange: '创建时间',
          keyword: '关键词',
          keywordPlaceholder: '项目名 / 所属用户显示名',
          orderId: '订单号（精确）'
        },
        statusEnum: {
          pendingQuote: '待报价',
          quoted: '已报价',
          paid: '已支付',
          archived: '已归档',
          cancelled: '已取消'
        },
        drawer: {
          tabs: {
            basic: '基本信息'
          },
          priceHistory: '价目历史',
          prdSnapshot: 'PRD 快照',
          confirmedVersionNo: '已确认版本号',
          prdVersionNo: 'PRD 版本号',
          demoVersionNo: 'Demo 版本号',
          scopeDeliverables: '范围·交付清单',
          scopeAcceptance: '范围·验收方式',
          scopeTimeline: '范围·工期口径',
          priceAmount: '金额',
          priceNote: '备注',
          priceOperator: '操作者',
          priceAt: '时间',
          paidAt: '支付时间',
          archivedAt: '归档时间',
          archiveOperator: '归档操作者',
          cancelledAt: '取消时间',
          cancelReason: '取消原因',
          cancelOperator: '取消操作者',
          downloadPackage: '下载源码包'
        },
        action: {
          quote: '报价',
          requote: '改价',
          scope: '范围录入',
          cancel: '取消订单',
          retryArchive: '重试归档',
          createContract: '创建合同'
        },
        scopeModal: {
          title: '订单范围录入',
          tip: '三段整组替换（不收半组）：留空即清空该段终态，作为合同冻结集工作底稿。',
          deliverablesPlaceholder: '交付清单（空＝清空该段）',
          acceptancePlaceholder: '验收方式（空＝清空该段）',
          timelinePlaceholder: '工期口径（空＝清空该段）',
          confirm: '整组提交'
        },
        quoteModal: {
          title: '提交报价',
          requoteTitle: '修改报价',
          amount: '报价金额（元）',
          note: '报价备注',
          amountPlaceholder: '请输入报价金额',
          notePlaceholder: '选填，至多 1000 字',
          confirm: '确认报价'
        },
        cancelModal: {
          title: '取消订单',
          tip: '订单 {orderId} 将被取消，此操作不可恢复。',
          reasonPlaceholder: '取消原因（必填）',
          confirm: '确认取消'
        },
        confirm: {
          retryArchive: '重试归档',
          target: '订单 {orderId}'
        },
        createContractConfirm: {
          title: '创建合同',
          tip: '将为订单 {orderId} 创建合同（冻结集取订单现值；已有活跃合同或前置不满足时将由服务端拒绝并提示）。'
        },
        success: {
          quoted: '报价成功',
          scopeEntered: '订单范围已录入',
          cancelled: '订单已取消',
          retried: '已触发归档重试',
          downloaded: '源码包下载成功',
          contractCreated: '合同已创建'
        }
      },
      payment: {
        tab: '付款核验',
        pendingTitle: '待核验付款清单',
        pendingBack: '返回工作台',
        pendingNoPermission: '当前账号无权查看待核验付款清单（缺少 admin:aiplatform:payment:read 权限）',
        pendingListTitle: '待核验付款节点',
        pendingEmpty: '暂无待核验付款节点',
        pendingColumn: {
          orderId: '订单号',
          projectName: '项目',
          owner: '归属账号',
          contractNo: '合同号',
          nodeName: '付款节点',
          nodeId: '节点 ID',
          amount: '应付金额',
          settledAmount: '累计已核到账',
          remainingAmount: '还需支付',
          voucherCount: '凭证张数',
          submittedAt: '提交时间'
        },
        empty: '暂无付款计划（创建合同后生成）',
        overview: '计划概览',
        projectName: '项目',
        owner: '归属账号',
        ownerGuest: '访客',
        contractNo: '合同号',
        totalAmount: '计划总额',
        totalSettled: '累计已核到账',
        createdAt: '计划创建时间',
        nodes: '付款节点',
        nodesEmpty: '待录入付款节点',
        node: {
          seq: '序号',
          name: '名称',
          amount: '金额',
          remarkCode: '附言码',
          kickoffGate: '开工门',
          kickoffGateTag: '开工门',
          status: '状态',
          settledAmount: '累计核到账',
          remainingAmount: '还需支付',
          operate: '操作'
        },
        vouchers: '凭证清单',
        vouchersEmpty: '暂无转账凭证',
        voucher: {
          node: '所属节点',
          fileName: '文件名',
          size: '大小',
          createdAt: '上传时间',
          download: '下载'
        },
        trails: '核验留痕',
        trailsEmpty: '暂无核验留痕',
        history: '历史计划',
        historyRow: {
          contractNo: '合同号',
          nodeCount: '节点数',
          totalAmount: '计划总额',
          totalSettled: '累计核到账',
          createdAt: '创建时间'
        },
        action: {
          enterNodes: '录入付款节点',
          reEnterNodes: '重录付款节点',
          verify: '到账核验',
          reject: '打回'
        },
        nodesModal: {
          title: '付款节点录入',
          tip: '整组替换提交（不收半组）：序号按列表序派生、附言码自合同号定格；支付活动开始后重录将由服务端拒绝。',
          addRow: '添加节点',
          namePlaceholder: '如：首期开工款',
          amountPlaceholder: '正数金额（元）',
          kickoffGate: '开工门',
          confirm: '整组提交'
        },
        verifyModal: {
          title: '到账核验',
          tip: '累计核到账达到节点金额时自动转为已到账（全额判定归服务端）；不足则留痕并回待支付。',
          confirmTitle: '确认到账核验',
          confirmContent: '节点「{name}」将按实到金额 ¥{amount} 录入核验并留痕，是否继续？',
          actualAmount: '实到金额（元）',
          actualAmountPlaceholder: '请输入实到金额',
          arrivedAt: '实到时间',
          voucherId: '关联凭证',
          voucherIdPlaceholder: '选填（该节点已传凭证）',
          channelRefNo: '渠道流水号',
          channelRefNoPlaceholder: '选填',
          basis: '依据/备注',
          basisPlaceholder: '选填，至多 1000 字',
          confirm: '确认核验'
        },
        rejectModal: {
          title: '打回凭证',
          tip: '节点 {name} 将被打回「待支付」（用户可重新上传凭证）；累计已核到账不动。',
          basisPlaceholder: '必填，至多 1000 字',
          confirm: '确认打回'
        },
        success: {
          nodesEntered: '付款节点已录入',
          verified: '核验已录入',
          rejected: '已打回',
          voucherDownloaded: '凭证下载成功'
        }
      },
      production: {
        tab: '生产承接',
        empty: '暂无生产承接（开工条件满足后系统建档）',
        projectName: '项目',
        status: '承接状态',
        contact: '交付联系人',
        nextStep: '下一步说明',
        progressNote: '进展更新',
        estimatedStartAt: '预计开始时间',
        transitions: '动作留痕',
        systemCreated: '系统建档',
        needsUserSupplement: '需用户补充',
        supplementStateUnknown: '当前状态未随承接读面下发',
        supplementConfirm: {
          setTitle: '置位需用户补充',
          clearTitle: '清零需用户补充',
          setTip: '置位后前台交付状态将盖帽为「需用户补充」，具体补充事项请在对话区沟通。',
          clearTip: '清零后前台交付状态恢复按生产承接两态呈现。'
        },
        action: {
          update: '更新信息',
          advance: '推进生产'
        },
        advanceConfirm: {
          title: '推进生产承接',
          tip: '将从「待安排生产」推进至「生产中」，依据随动作留痕。',
          basisPlaceholder: '推进依据（必填，至多 1000 字）'
        },
        updateModal: {
          title: '生产承接信息更新',
          tip: '整组替换提交（不收半组）：四段留空即清空终态，预计开始时间清空即回待安排；依据必填留痕。',
          contactPlaceholder: '交付联系人（空＝清空）',
          nextStepPlaceholder: '下一步说明（空＝清空）',
          progressNotePlaceholder: '进展更新（空＝清空）',
          estimatedStartAtPlaceholder: '预计开始时间（空＝清空）',
          basisPlaceholder: '依据（必填，至多 1000 字）',
          confirm: '整组更新'
        },
        success: {
          updated: '生产承接信息已更新',
          advanced: '已推进至生产中',
          supplementSet: '需用户补充已置位',
          supplementCleared: '需用户补充已清零'
        }
      },
      project: {
        title: '项目管理',
        detailTitle: '项目详情',
        back: '返回项目列表',
        noPermission: '当前账号无权查看项目（缺少 admin:aiplatform:project:read 权限）',
        loadErrorTitle: '项目详情加载失败',
        projectId: '项目 ID',
        name: '项目',
        owner: '归属账号',
        ownerAccountId: '归属账号',
        ownerGuest: '访客',
        type: '类型',
        status: '状态',
        containerStatus: '容器状态',
        preview: '预览链接',
        previewOpen: '打开预览',
        previewCopy: '复制链接',
        previewCopied: '预览链接已复制',
        previewHibernatedHint: '项目容器处于休眠，首次打开预览可能需要等待容器启动',
        previewNotGenerated: '尚未生成（无预览链接）',
        archived: '归档',
        archivedYes: '是',
        archivedNo: '否',
        createdAt: '创建时间',
        updatedAt: '更新时间',
        detail: '详情',
        /** 一键回收（#105）：详情页回收钮——项目连同工作区全删，按 project:reclaim 码显隐 */
        reclaim: '回收项目',
        reclaimConfirm: {
          title: '回收项目',
          tip: '项目连同工作区全删：在飞 run 先级联停止 → 工作区销毁 → 项目真删；受理即删，不可恢复'
        },
        /** 项目详情七页签（query `tab` 值：overview／conversation／prd／versions／files／production／billing） */
        detailTabs: {
          overview: '概览',
          conversation: '对话',
          prd: 'PRD',
          versions: '版本',
          files: '文件',
          production: '生产承接',
          billing: '资金'
        },
        /** 项目归属账号可搜索下拉（项目清单筛选与资金签扣减源改选共用） */
        userSelect: {
          placeholder: '选择平台用户（可搜索）',
          fallbackPlaceholder: '账户 ID（无用户查看权限，手输）'
        },
        /** 项目可搜索下拉（#143：素材／标注／知识观测项目筛选共用） */
        projectSelect: {
          placeholder: '选择项目（可搜索）',
          fallbackPlaceholder: '项目 ID（无项目查看权限，手输）'
        },
        /** 容器状态六档筛选文案（行内展示仍直读 containerStatusName） */
        containerStatusEnum: {
          notGenerated: '未生成',
          starting: '启动中',
          sealed: '已封存',
          hibernated: '休眠',
          running: '运行中',
          error: '异常'
        },
        /** 保持运行开关操作记录（GET /projects/{id}/keep-running-actions） */
        keepRunningActions: {
          title: '保持运行动作记录',
          empty: '暂无保持运行动作记录',
          actedAt: '动作时间',
          action: '动作',
          note: '备注',
          operator: '操作者'
        },
        /** 保持运行（#132）：清单列/三态筛选/详情展示与开关动作（写码 project:write） */
        keepRunning: {
          column: '保持运行',
          label: '保持运行',
          off: '未开启',
          placeholder: '—',
          filter: {
            all: '全部',
            on: '开着',
            off: '关闭'
          },
          note: '保持运行备注',
          enabledAt: '保持运行打开时间',
          starting: '正在启动',
          startingHint: '唤醒在后台进行中，进展或失败原因可到对应沙箱详情查看',
          enableAction: '打开保持运行',
          disableAction: '关闭保持运行',
          modal: {
            title: '打开保持运行',
            noteLabel: '备注（选填，至多 200 字）',
            notePlaceholder: '填写开启原因等备注',
            confirm: '确认打开'
          },
          disableConfirm: {
            title: '关闭保持运行',
            tip: '关闭后下一次定时扫描会按原闲置时间照常休眠或封存该项目',
            confirm: '确认关闭'
          },
          success: {
            enabled: '已打开保持运行',
            disabled: '已关闭保持运行'
          }
        },
        form: {
          createdRange: '创建时间',
          keyword: '关键词',
          keywordPlaceholder: '项目名 / 所属用户显示名',
          containerStatus: '容器状态',
          containerStatusPlaceholder: '容器状态（全部）',
          projectId: '项目 ID（精确）'
        },
        statusEnum: {
          all: '全部',
          inProgress: '进行中',
          archived: '已归档'
        },
        drawer: {
          workspaceId: '工作区 ID',
          prdProducedAt: 'PRD 产出时间',
          generatedAt: '首次生成时间',
          activeOrder: '未终结订单',
          latestOrder: '最近订单',
          noActiveOrder: '无未终结订单',
          noOrder: '从未下单',
          costSummary: '成本汇总',
          costUnpriced: '存在未计价用量（成本不完整）',
          costComplete: '成本完整',
          answered: '已答',
          pendingAnswer: '待答',
          questionOrdinal: '第 {n} 问',
          emptyConversation: '暂无对话记录',
          payloadMissing: '载荷缺位',
          questionMultiple: '可多选',
          annotationSelect: '点选',
          annotationCircle: '圈选',
          annotationComment: '批注',
          quoteQuoted: '首次报价',
          quoteRepriced: '改价',
          quoteCopy: '复制订单号',
          quoteCopied: '订单号已复制',
          quoteRepricedTip: '改价即刻对用户可见（用户侧将收到改价通知）',
          prdUpdatedAt: 'PRD 更新时间',
          prdEmpty: '暂无 PRD',
          versionNo: '版本号',
          versionCommit: '提交',
          versionSubject: '主题',
          versionRunId: '构建 Run',
          versionCommittedAt: '成版时间',
          versionCurrent: '当前版',
          versionConfirmed: '已确认',
          versionRollbackFrom: '回滚源版本',
          runNone: '无（回滚版本）',
          versionEmpty: '暂无版本（尚无收口）',
          closingCard: '收尾卡',
          closingMissing: '收尾卡缺位（本轮无收口载荷）',
          closingSummary: '摘要',
          closingPrdChanged: 'PRD 变更',
          closingSystemChanged: '系统变更',
          closingFiles: '文件变更',
          closingDuration: '耗时',
          closingSelfTest: '自测',
          closingSelfTestItems: '{n} 项',
          closingVersion: '版本',
          durationH: '{n} 时',
          durationM: '{n} 分',
          durationS: '{n} 秒',
          downloadPackage: '下载文件包',
          filesEmpty: '暂无交付文件',
          filesSelectHint: '在文件树中选择文件查看内容',
          previewUnavailable: '无法预览'
        },
        billing: {
          sourceAccount: '账户余额',
          sourceProject: '项目余额',
          pool: '项目余额池',
          poolEmpty: '尚未入池',
          source: '扣减源',
          sourceEmpty: '未选择',
          sourceAccountLabel: '来源账户',
          sourceSelectedAt: '源选定时间',
          paidState: '付费状态',
          paid: '已付费',
          trial: '试用',
          modifyTitle: '修改扣减源',
          modifyHint: '选「账户余额」须用下方可搜索平台用户下拉选定账户；源调整不动账，提交前需二次确认',
          selectedAccount: '来源账户',
          projectIdLabel: '项目 ID',
          newSource: '新扣减源',
          modifySubmit: '修改扣减源',
          confirmTitle: '确认修改扣减源',
          confirmTip: '修改后该项目后续扣减将按新扣减源结算；此操作将留痕记录操作者',
          confirmSubmit: '确认修改',
          success: '扣减源已更新'
        },
        success: {
          downloaded: '文件包下载成功'
        }
      },
      workspace: {
        title: '沙箱管理',
        detailTitle: '沙箱详情',
        workspaceId: '工作区 ID',
        containerName: '容器名',
        networkName: '预览网络名',
        kind: '环境类型',
        status: '置备状态',
        provisionError: '置备失败原因',
        desiredState: '期望态',
        containerState: '容器实态',
        lastTouchAt: '最近触碰',
        volumeSize: '卷大小',
        sealedAt: '封存时刻',
        archivePath: '封存包寻址键',
        archiveSize: '封存包大小',
        createdAt: '创建时间',
        updatedAt: '更新时间',
        detail: '详情',
        more: '操作',
        /** 一键回收（#105）：抽屉回收钮 + 清单失联行「确认回收」（lostAt 非 null 才渲染，按 workspace:reclaim 码显隐） */
        reclaim: '回收沙箱',
        reclaimLost: '确认回收',
        /** 所属项目开启保持运行标记（#132） */
        keepRunning: '保持运行',
        form: {
          desiredPlaceholder: '期望态（缺省全部）',
          actualPlaceholder: '容器实态（缺省全部）',
          projectId: '项目 ID',
          projectIdPlaceholder: '项目 ID（精确）'
        },
        desiredEnum: {
          running: '运行',
          hibernated: '休眠',
          sealed: '封存'
        },
        actualEnum: {
          running: '运行中',
          stopped: '已停止',
          absent: '无容器',
          unknown: '未知'
        },
        /** 实态列采样快照口径（BFF #126）：未采样占位 + 新鲜度标注（X 分钟/小时前；超 24h 兜底完整时刻） */
        notSampled: '未采样',
        sampledMinutesAgo: '采样于 {n} 分钟前',
        sampledHoursAgo: '采样于 {n} 小时前',
        sampledAtTime: '采样于 {time}',
        /** 在册失联口径（BFF #127/#104）：lostAt 非 null＝项目行已删物理资源仍在的静止现场——标记 + 失联时长标注 */
        lostAt: '在册失联',
        lostMinutesAgo: '失联于 {n} 分钟前',
        lostHoursAgo: '失联于 {n} 小时前',
        lostAtTime: '失联于 {time}',
        drawer: {
          project: '所属项目',
          projectId: '项目 ID',
          projectName: '项目名称',
          projectArchived: '已归档',
          projectArchivedYes: '是',
          projectArchivedNo: '否',
          noProject: '无所属项目（工作区先于项目存在）',
          resources: '中间件资源',
          resourcesEmpty: '无中间件资源'
        },
        action: {
          wake: '唤醒',
          hibernate: '休眠',
          rebuild: '重建',
          seal: '封存'
        },
        confirm: {
          wake: '唤醒沙箱',
          wakeTip: '等待就绪后返回（封存态走深度唤醒，分钟级）',
          hibernate: '强制休眠',
          hibernateTip: '立即删除容器、保留卷，期望态置为休眠',
          rebuild: '强制重建',
          rebuildTip: '杀掉现有容器并幂等重建（卷保留、数据不动），收敛回就绪',
          seal: '封存沙箱',
          sealTip: '删容器 → 整卷打包落存储 → 删卷；恢复走「唤醒」',
          reclaimTitle: '回收沙箱',
          reclaimTip: '只删单台沙箱（容器/卷/注册表行三清），项目仍在；受理即删，残留归收编通道',
          target: '容器 {containerName}'
        },
        success: {
          wake: '沙箱已唤醒',
          hibernate: '沙箱已休眠',
          rebuild: '沙箱已重建',
          seal: '沙箱已封存'
        }
      },
      cost: {
        title: '成本中心',
        window: '时间窗',
        windowRequired: '请选择时间窗后查询（[from, to) 半开区间）',
        overview: '平台 token 用量总览',
        byModel: '按模型分解',
        byAgentKind: '按智能体分解',
        costBuckets: '按币种成本',
        costBucketsEmpty: '暂无已计价成本（无用量或全部未配价）',
        byBillingItem: '按计费项',
        byBillingItemEmpty: '暂无计费项用量',
        billingItem: '计费项',
        meteringUnit: '计量单位',
        quantity: '数量',
        byBucket: '成本切片桶',
        byBucketEmpty: '暂无切片桶用量',
        bucket: '切片桶',
        bucketUnpriced: '未配价',
        byModelCost: '分模型成本（按时段带）',
        provider: 'Provider',
        model: '模型',
        band: '时段带',
        /** band/bandName 双 null 的呈现——无规则行通道/按张行常态（非「未配置」）。 */
        bandNone: '不区分时段',
        tier: {
          input: '输入',
          output: '输出',
          cacheRead: '缓存读',
          cacheWrite: '缓存写',
          reasoning: '推理'
        },
        unpriced: {
          title: '未配价用量警示',
          tip: '窗口内存在无生效单价的用量（数量只计无价分量，单位随计费项）——请到「单价表」补价；补价只影响此后事件，历史成本不漂移',
          provider: 'Provider',
          model: '模型',
          billingItem: '计费项',
          quantity: '无价数量'
        },
        projects: {
          title: '项目成本（成本降序）',
          projectId: '项目 ID',
          projectName: '项目名',
          cost: '成本',
          pricing: '配价状态',
          allUnpriced: '全未配价',
          priced: '已配价'
        },
        /** 项目成本表关键字筛选（#144：项目名包含匹配） */
        filter: {
          keyword: '关键字',
          keywordPlaceholder: '项目名包含匹配'
        },
        drawer: {
          detailTitle: '项目成本下钻',
          unpricedTitle: '未配价计费项',
          unpricedEmpty: '成本构成完整（无未配价计费项）'
        },
        states: {
          noData: '暂无数据',
          loadFailed: '加载失败'
        }
      },
      priceEntry: {
        title: '单价表',
        tab: {
          list: '单价表',
          timeBand: '时段规则'
        },
        id: '行 ID',
        provider: 'Provider',
        model: '模型',
        billingItem: '计费项',
        meteringUnit: '计量单位',
        unitSize: '单位数',
        band: '时段带',
        /** band/bandName 双 null 的呈现——存量行/按张/按次行常态（非「未配置」）。 */
        bandNone: '不区分时段',
        unitPrice: '单价（每单位数个计量单位）',
        /** 单价列内口径注记：单价＝每 unitSize 个计量单位的价格。 */
        perUnit: '每 {unitSize} {meteringUnit}',
        currency: '币种',
        effectiveFrom: '生效起点',
        effectiveTo: '生效止点',
        operator: '操作者',
        current: '当前',
        /** 改价弹窗与停用确认共用的目标对账行（匹配键四件套插值——含时段带）。 */
        target: '目标：{provider} / {model} · {billingItemName} · {bandName}',
        action: {
          reprice: '改价',
          deactivate: '停用'
        },
        form: {
          providerPlaceholder: '精确匹配，如 deepseek',
          modelPlaceholder: '精确匹配，如 deepseek-v4-flash'
        },
        repriceModal: {
          title: '原子改价',
          unitPrice: '单价（每单位数个计量单位）',
          unitPricePlaceholder: '明文小数，如 0.00000132',
          unitSize: '单位数',
          unitSizePlaceholder: '留空沿用被关行，正整数',
          unitSizeInvalid: '须为正整数（留空沿用被关行）',
          currency: '币种（ISO 4217）',
          effectiveFrom: '生效起点',
          confirm: '确认改价',
          receiptTitle: '改价回执（同事务关一行、开一行）',
          receiptClosed: '已关行',
          receiptOpened: '新开行',
          receiptOpen: '敞口生效中',
          receiptNote: '新行自生效起点计价；预发布行在起点前旧价仍生效',
          done: '完成'
        },
        confirm: {
          deactivate: '停用单价行',
          deactivateTip: '即时关行不接新行——此后该匹配键用量进「未配价警示」'
        },
        success: {
          repriced: '改价成功',
          deactivated: '单价行已停用'
        }
      },
      material: {
        title: '知识素材',
        noPermission: '当前账号无权查看知识素材（缺少 admin:aiplatform:material:read 权限）',
        detailTitle: '素材详情',
        id: '素材 ID',
        kind: '类别',
        materialTitle: '标题',
        project: '来源项目',
        projectId: '来源项目 ID',
        projectName: '来源项目名',
        status: '状态',
        sunkAt: '沉淀时间',
        operator: '操作者',
        detail: '详情',
        statusEnum: {
          enabled: '启用',
          disabled: '停用'
        },
        action: {
          disable: '停用',
          enable: '启用',
          delete: '删除'
        },
        form: {
          statusPlaceholder: '状态（缺省全部）',
          sunkRange: '沉淀时间区间',
          keyword: '关键字',
          keywordPlaceholder: '标题包含匹配',
          projectIdPlaceholder: '选择来源项目（可搜索）'
        },
        drawer: {
          content: '素材全文（PRD）'
        },
        confirm: {
          /** 三写确认框共用的目标对账行（素材标题插值）。 */
          target: '目标：{title}',
          disable: '停用素材',
          disableTip: '全部块退出生成命中（可逆——可经「启用」恢复；重沉淀不复活）',
          enable: '启用素材',
          enableTip: '全部块恢复参与生成命中',
          delete: '删除素材',
          deleteTip: '治理移除登记行与全部块、不动来源项目，不可逆'
        },
        success: {
          disable: '素材已停用',
          enable: '素材已启用',
          delete: '素材已删除'
        }
      },
      skill: {
        title: '技能管理',
        tab: {
          list: '技能列表',
          assignment: '指派配置'
        },
        detailTitle: '技能详情',
        back: '返回技能管理',
        noPermission: '当前账号无权查看技能管理（缺少 admin:aiplatform:skill:read 权限）',
        loadErrorTitle: '技能加载失败',
        id: '技能柄',
        name: '技能名',
        description: '描述',
        source: '来源',
        sourcePackage: '来源包',
        version: '版本',
        status: '状态',
        operator: '最近操作',
        updateAvailable: '可更新',
        updatable: '可更新',
        detail: '详情',
        more: '操作',
        install: '安装技能',
        action: {
          disable: '停用',
          enable: '启用',
          uninstall: '卸载',
          update: '更新',
          traces: '留痕'
        },
        drawer: {
          basic: '基本信息',
          frontmatter: 'Frontmatter 键值',
          frontmatterEmpty: '（无 frontmatter）',
          content: 'SKILL.md 正文',
          resources: 'scripts/ 资源'
        },
        /** 使用计数观测面（#71）：loadCount JSON string 三态文案。 */
        loadCount: '使用次数',
        lastLoadedAt: '最近使用',
        loadNever: '从未加载',
        loadBuiltinNa: '内置不适用',
        installModal: {
          title: '安装技能',
          receiptTitle: '安装完成',
          receiptNote: '本次装入 {count} 项：',
          done: '完成',
          confirm: '安装',
          tip: '安装＝固化当前 HEAD 快照（版本＝装时 commit）；排除目录段命中仓库相对路径任一段即不入库。',
          repoUrl: '仓库地址',
          repoUrlPlaceholder: 'git 仓库地址（https/ssh）',
          excludeDirs: '排除目录段',
          excludeDirsPlaceholder: '输入目录段后回车（可多个）'
        },
        updateModal: {
          title: '更新完成',
          done: '完成',
          noOp: '远端未前进，未落痕（幂等——无任何变更）',
          updatedNote: '已重拉远端快照并留痕。',
          removed: '移除技能：',
          removedEmpty: '无移除',
          terminal: '更新后该来源包全部条目'
        },
        tracesDrawer: {
          title: '更新留痕',
          empty: '暂无更新留痕'
        },
        confirm: {
          /** 写确认框共用的目标对账行（技能名/来源包插值）。 */
          target: '目标：{name}',
          updateTarget: '来源包：{sourcePackage}',
          disable: '停用技能',
          disableTip: '退出装配候选（可逆——可经「启用」恢复）',
          enable: '启用技能',
          enableTip: '恢复装配候选',
          uninstall: '卸载技能',
          uninstallTip: '库行删除不可逆；有指派在身将被拒绝（先解绑再卸载）',
          update: '更新技能包',
          updateTip: '重拉远端快照并留痕；远端已删且被指派的技能会令更新整体拒绝'
        },
        success: {
          disable: '技能已停用',
          enable: '技能已启用',
          uninstall: '技能已卸载'
        }
      },
      /** 指派配置页（#68——技能线 assignments 2 端点；行上下文列文案复用 skill.* 同字段键）。 */
      skillAssignment: {
        title: '指派配置',
        slot: {
          main: '主智能体',
          executor: 'run 执行体'
        },
        empty: {
          description: '暂无可指派技能——指派选项为技能管理中已安装的技能（内置技能不参与指派）',
          action: '去技能管理安装'
        },
        save: '保存指派',
        saved: '已保存 {slot} 指派'
      },
      /** 智能体配置页（#69 初建；#118 两座＋13 件读面＋4 件全量 PUT＋边缘四把＋工具面；#127 追平——23 件读面／8 件全量写／20 件留痕／工具双槽位）。 */
      agentConfig: {
        title: '智能体配置',
        detailTitle: '智能体配置详情',
        back: '返回智能体配置',
        noPermission: '当前账号无权查看智能体配置（缺少 admin:aiplatform:agent-config:read 权限）',
        notFoundTitle: '智能体配置不存在',
        notFoundTip: '未知的配置键：{agentKey}',
        detail: '详情',
        detailTabs: {
          config: '配置',
          traces: '变更留痕',
          edge: '边缘调用点',
          tools: '工具面'
        },
        list: {
          agentKey: '配置键',
          agentName: '名称',
          modelConfigKey: '生效模型配置',
          systemPrompt: '系统提示词',
          lastWrite: '最近写者',
          updatedAt: '更新时间'
        },
        tab: {
          tools: '工具面',
          edge: '边缘调用点'
        },
        agent: {
          main: '主智能体',
          executor: 'run 执行体'
        },
        edge: {
          naming: '项目取名',
          compaction: '上下文压缩',
          classification: '入口分类',
          refinement: '候选经验提炼'
        },
        edit: {
          systemPrompt: '系统提示词',
          systemPromptPlaceholder: '留空＝清空覆盖，回落枚举默认',
          modelConfigKey: '模型配置',
          modelConfigKeyPlaceholder: '请选择模型配置；清空保存后回落枚举默认',
          configDisabled: '已停用',
          overridden: '已覆盖',
          defaultTag: '枚举默认',
          edgeDefaultTag: '代码缺省',
          fallbackPrompt: '清空覆盖后回落枚举默认提示词',
          fallbackModel: '清空覆盖后回落 {model}',
          viewDefault: '查看默认',
          clearOverride: '清空覆盖',
          clearedOverride: '已清空「{field}」覆盖，回落默认',
          safetySection: '内容安全审核',
          safetyTip: '缺省开；显式关闭作用于需求梳理对话与生成后的对话区，清空覆盖回落默认开。',
          limitsSection: '生成上限',
          limitsTip: '留空＝清空覆盖回落默认；0＝显式不限；正数＝设限（仅整数）。保存时全量提交。',
          fallbackLimit: '清空覆盖后回落 {value}',
          limitPlaceholder: '留空＝默认；0＝不限',
          toolsSection: '增强工具开关（存储态）',
          toolsTip: '关闭即退出主智能体装配面、开启即回归；保存时随配置全量提交。',
          lastWrite: '最近写者：{name} · {time}',
          neverConfigured: '从未配置',
          save: '保存配置',
          saved: '已保存「{agent}」配置'
        },
        traces: {
          title: '变更留痕',
          empty: '暂无变更留痕',
          noVisibleChange: '（无可见值面变更）',
          rollback: '回滚',
          rollbackTitle: '回滚此变更',
          rollbackTip: '将把该次变更前的旧值写回——等价于一次新变更，将留下新的留痕。',
          rolledBack: '已回滚（旧值已写回）'
        },
        field: {
          systemPrompt: '系统提示词',
          modelConfigKey: '模型配置',
          webSearch: '联网搜索',
          fetchUrl: '网页抓取',
          safetyCheck: '内容安全审核',
          roundsLimit: '轮数上限',
          durationLimitMinutes: '时长上限（分钟）',
          promptTokensLimit: '提示词 Token 上限'
        },
        /** 留痕/时间线值面呈现：null＝缺省回落态、布尔两态、上限 0＝不限。 */
        defaultValue: '（默认）',
        stateOn: '开',
        stateOff: '关',
        limitUnlimited: '不限',
        tool: {
          name: '工具名',
          kind: '类别',
          enabled: '挂载',
          description: '描述',
          kindLabel: {
            skeleton: '骨架',
            enhancement: '增强',
            builtin: '内建'
          },
          stateOn: '开启',
          stateOff: '关闭',
          toggled: '{tool} 已{state}'
        }
      },
      /** 一键回收回执（#105——BFF #129 镜像 aiplatform #490/ADR-0045；项目/沙箱两端点同形回执共用呈现）。 */
      reclaim: {
        receiptTitle: '回收回执',
        done: '知道了',
        scope: '回收范围',
        scopeProject: '项目级（项目连同工作区全删）',
        scopeWorkspace: '工作区级（只删单台沙箱，项目仍在）',
        projectId: '项目 ID',
        workspaceId: '工作区 ID',
        runsStopped: '级联停止在飞 run',
        yes: '是',
        no: '否',
        faces: '逐面结果',
        face: {
          container: '容器',
          volume: '卷',
          registryRow: '注册表行',
          projectRow: '项目行'
        },
        faceStatus: {
          clean: '已清',
          residue: '残留',
          unknown: '未知',
          untouched: '未触碰'
        },
        residueFree: '零残留判据',
        allClean: '回收完成，零残留',
        residueWarning: '回收未全成——残留归收编通道（扫描轮/手动清扫收编），不提供重试',
        operator: '操作者',
        reclaimedAt: '回收时刻'
      },
      /** 资源面（#108——BFF #128 镜像 aiplatform #489/ADR-0045：资源大盘六面＋手动清扫回执）。 */
      resource: {
        title: '资源大盘',
        /** 采样新鲜度（null＝未采样——非零/缺测）；「缺测」tag＝docker 不可达轮列内 null */
        notSampled: '未采样',
        sampling: '采样中',
        na: '缺测',
        loadError: '资源大盘加载失败',
        sampledMinutesAgo: '采样于 {n} 分钟前',
        sampledHoursAgo: '采样于 {n} 小时前',
        sampledAtTime: '采样于 {time}',
        host: {
          title: '主机盘面',
          path: '测量锚路径',
          total: '总量',
          used: '已用',
          usable: '可用',
          usedNote: '已用＝总量−可用派生（与 df Used 列含保留块口径略异）'
        },
        docker: {
          title: 'Docker 用量',
          count: '计数',
          size: '体量',
          face: {
            image: '镜像',
            container: '容器',
            volume: '本地卷',
            buildCache: 'Build Cache'
          }
        },
        orphans: {
          title: '无主资源',
          container: '无主容器',
          volume: '无主卷',
          note: '口径＝docker 侧 ws-<id>/vol-ws-<id> 对注册表求差；docker system df「可回收」口径含休眠卷，永不进本面'
        },
        lost: {
          title: '在册失联',
          count: '失联工作区',
          note: '只标记待人工裁决——处置出口＝一键回收；在册≠无主，不得当无主自动清'
        },
        lastSweep: {
          title: '最近手动清扫',
          none: '从未手动清扫',
          operator: '操作者',
          sweptAt: '清扫时刻',
          sweptContainers: '收编容器',
          sweptVolumes: '收编卷',
          skippedCount: '跳过数',
          failedCount: '删除未成数'
        },
        sweep: {
          action: '手动清扫',
          confirmTitle: '确认手动清扫？',
          confirmContent:
            '手动清扫＝对无主资源点名收编（早于宽限线创建才动刀）；在册资源〔含休眠保卷〕与宽限窗内新建资源不动；删除未成下轮扫描自愈。不消费 docker system df「可回收」口径。',
          receiptTitle: '清扫回执',
          done: '知道了',
          registryUnreachable: '注册表不可达——一刀未动，如实呈报（不重试）',
          operator: '操作者',
          sweptAt: '清扫时刻',
          graceLine: '宽限线',
          sweptContainers: '收编容器',
          sweptVolumes: '收编卷',
          skippedCount: '跳过数',
          failedCount: '删除未成数',
          items: '逐项处置',
          itemsEmpty: '无处置项',
          kind: {
            container: '容器',
            volume: '卷'
          },
          disposition: {
            swept: '已收编',
            skipped: '跳过',
            failed: '删除未成'
          },
          skipReason: {
            registered: '在册',
            graceWindow: '宽限窗内',
            timestampUnreadable: '时刻不可读'
          }
        }
      },
      /** 飞轮三个数（#116——BFF #145 镜像 aiplatform #643／ADR-0058：全量分组汇总对比卡＋按项目分页表）。 */
      flywheel: {
        title: '飞轮三个数',
        subtitle: '按筛选口径（不随分页变化）· 只看趋势，不打分不设目标',
        noPermission: '当前账号无权查看飞轮三个数（缺少 admin:aiplatform:knowledge:read 权限）',
        loadError: '飞轮三个数加载失败',
        filter: {
          keyword: '项目名关键字',
          keywordPlaceholder: '项目名包含匹配'
        },
        summary: {
          withHitTitle: '有命中组',
          withoutHitTitle: '无命中组',
          projectCount: '项目数',
          avgModificationRounds: '平均修改轮数',
          avgMissedRounds: '平均没做对轮数'
        },
        table: {
          title: '项目明细',
          projectId: '项目 ID',
          projectName: '项目名',
          modificationRounds: '修改轮数',
          missedRounds: '没做对轮数',
          hitCount: '命中次数',
          latestHitAt: '最近命中时间',
          hasHit: '是否有命中'
        },
        hitEnum: {
          yes: '有命中',
          no: '无命中'
        }
      },
      /** 知识观测（#117——BFF #145 镜像 aiplatform #639：向量健康卡＋命中留痕清单合一页）。 */
      knowledge: {
        noPermission: '当前账号无权查看知识观测（缺少 admin:aiplatform:knowledge:read 权限）',
        tab: {
          retrievals: '命中留痕',
          health: '向量健康',
          flywheel: '飞轮三个数'
        },
        health: {
          title: '向量服务健康',
          reprobe: '重新探活',
          status: '服务状态',
          available: '可用',
          unavailable: '不可用',
          unavailableTip: '探活失败仅反映服务当前不可用，不影响主流程；下方命中为空时可据此区分服务异常与无命中',
          checkedAt: '检查时间',
          elapsedMs: '探活耗时',
          loadError: '向量服务健康探活请求失败'
        },
        filter: {
          title: '命中留痕筛选',
          projectId: '项目 ID',
          projectIdPlaceholder: '选择项目（可搜索）',
          timeRange: '检索时间（闭区间）'
        },
        table: {
          title: '命中留痕',
          id: '留痕 ID',
          projectId: '项目 ID',
          projectName: '项目名',
          recordedAt: '检索时间',
          state: '检索状态',
          hits: '命中条目',
          sourceProject: '来源项目',
          emptyNoHits: '检索正常，无匹配条目',
          emptyDegraded: '向量服务不可用或检索异常，未返回命中'
        },
        stateEnum: {
          hit: '已命中',
          noHits: '无命中',
          degraded: '已降级'
        }
      },
      /** 生成过程统计（#121——BFF #147 镜像 aiplatform #677/#682/#683：六读口一页一码）。 */
      runRecords: {
        noPermission: '当前账号无权查看生成过程统计（缺少 admin:aiplatform:run-records:read 权限）',
        enums: {
          category: {
            timeout: 'bash 执行超时',
            guardRejected: '平台守卫拒命',
            invalidParams: '工具参数校验失败',
            replacementNotFound: '替换目标未找到或不唯一',
            readOutOfRange: '读取越界',
            fileNotFound: '目标文件不存在',
            nonUtf8: '非 UTF-8 文本',
            envFailure: '环境故障',
            unclassified: '未归类'
          },
          bucket: {
            model: '模型等待',
            command: '命令执行',
            tool: '其余工具',
            platform: '平台开销'
          },
          action: {
            install: '安装',
            build: '构建',
            typecheck: '类型检查',
            dev: '开发服务',
            test: '测试',
            db: '数据库',
            http: 'HTTP',
            script: '脚本',
            other: '其它'
          },
          ending: {
            natural: '自然完成',
            platformInterrupted: '平台中断',
            unknown: '未记录'
          },
          runType: {
            generate: '首建',
            fix: '迭代'
          },
          kind: {
            summary: '工作总结',
            failureLedger: '失败留账'
          }
        },
        effectiveWindow: '服务端生效窗口（闭区间）：',
        effectiveWindowSuffix: '（窗口缺省＝近 7 天，由服务端解析并回显）',
        filter: {
          title: '统计筛选',
          timeRange: '统计窗口（闭区间）',
          runType: '生成种类',
          runTypePlaceholder: '全部（首建＋迭代）',
          version: '平台版本戳',
          versionPlaceholder: '版本戳精确匹配',
          projectId: '项目',
          projectIdPlaceholder: '选择项目（可搜索，仅错误视图）',
          runKind: '记录种类',
          runKindPlaceholder: '全部（仅错误视图）'
        },
        errors: {
          title: '错误类别聚合',
          empty: '窗口内无错误类别数据',
          category: '错误类别',
          count: '总次数',
          projects: '涉及项目数',
          recovered: '恢复次数',
          wasted: '白烧时间近似',
          byProject: '按项目分布（点击下钻）',
          unclassifiedTitle: '未归类排前文案（前 10）',
          unclassifiedEmpty: '没有未归类错误'
        },
        signals: {
          title: '失控苗头触发率',
          repeatReminders: '重复提醒',
          errorStreak: '最长连错＞3',
          todoStuck: '清单单项卡＞30 分钟',
          triggered: '触发',
          runsDivider: '/',
          runs: '可判定',
          runsUnit: '场'
        },
        time: {
          title: '耗时结构',
          empty: '窗口内无耗时数据',
          runs: '进聚合',
          runsUnit: '场',
          total: '四桶合计',
          handbacks: '完成检查交回',
          handbacksUnit: '次',
          buckets: '四桶合计与占比',
          commandByAction: '命令按动作类型分布',
          noCommands: '窗口内无命令执行'
        },
        dist: {
          title: '时长与费用分位数',
          empty: '窗口内无分位数据',
          runs: '进分位窗口',
          runsUnit: '场',
          durationMedian: '时长中位数',
          medianNote: '最近秩法·不取平均',
          durationP90: '时长 90 分位',
          p90Note: '最近秩法·不取平均',
          costTitle: '费用分位（按币种各算）',
          costEmpty: '窗口内无费用（未配价等）',
          medianShort: '中位',
          p90Short: 'p90',
          costRuns: '该币种'
        },
        daily: {
          title: '按日汇总',
          empty: '窗口内无场次',
          date: '日期',
          runs: '场数',
          byEnding: '各结束方式场数',
          duration: '总用时',
          cost: '总费用'
        },
        drawer: {
          title: '项目逐场记录',
          projectId: '项目 ID',
          empty: '该项目无逐场记录',
          createdAt: '落库时间',
          runId: '场次',
          kind: '种类',
          ending: '结束方式',
          continued: '接着做',
          continuedYes: '接着做',
          continuedNo: '未接着做',
          stats: '每场统计（原样摘要）',
          legacyNoStats: '老档无统计（#677 前）',
          modelCalls: '调用 {n} 次',
          handbacks: '交回 {n} 次',
          repeatReminders: '重复提醒 {n} 次',
          rawStats: '查看原始 stats'
        }
      },
      /** 合同域（#87 A 批 T1——六态人工承接：清单/详情三段/七写）。 */
      contract: {
        title: '合同管理',
        detailTitle: '合同详情',
        back: '返回合同列表',
        noPermission: '当前账号无权查看合同（缺少 admin:aiplatform:contract:read 权限）',
        loadErrorTitle: '合同详情加载失败',
        contractId: '合同 ID',
        contractNo: '合同号',
        orderId: '订单号',
        projectId: '项目 ID',
        projectName: '项目',
        status: '状态',
        version: '版本',
        amount: '金额',
        createdAt: '创建时间',
        detail: '详情',
        more: '操作',
        needsUpdate: '需更新',
        form: {
          status: '状态（可多选）',
          createdRange: '创建时间',
          keyword: '关键词',
          keywordPlaceholder: '合同号 / 项目名 / 所属用户显示名',
          orderId: '订单号（精确）',
          contractNo: '合同号（精确）'
        },
        statusEnum: {
          preparing: '准备中',
          pendingSign: '待核对与签署',
          signing: '签署进行中',
          signed: '签署完成',
          failed: '签署失败或过期',
          withdrawn: '已撤回或作废'
        },
        drawer: {
          basic: '合同信息',
          scopeSnapshot: '范围快照（冻结）',
          prdSnapshot: 'PRD 确认版全文',
          transitions: '动作时间线',
          transitionsEmpty: '暂无动作留痕',
          confirmedVersionNo: '已确认版本号',
          prdVersionNo: 'PRD 版本号',
          demoVersionNo: 'Demo 版本号',
          partyA: '甲方主体',
          partyB: '乙方主体',
          projectScope: '项目范围',
          paymentPlan: '付款计划',
          scopeDeliverables: '交付清单',
          scopeAcceptance: '验收方式',
          scopeTimeline: '工期口径',
          partyASigned: '甲方签署位',
          partyBSigned: '乙方签署位',
          signedYes: '已签',
          signedNo: '未签'
        },
        action: {
          advance: '推进',
          fail: '失败或过期',
          withdraw: '撤回',
          void: '作废',
          sign: '签署标记',
          record: '草稿重录'
        },
        actionModal: {
          title: '合同{action}',
          confirm: '确认{action}',
          tip: '合同 {contractNo} 将执行「{action}」，操作依据将留痕。',
          partyA: '甲方（客户方）',
          partyB: '乙方（服务方）',
          basisPlaceholder: '必填，至多 1000 字',
          reasonPlaceholder: '原因（必填，至多 1000 字）',
          confirmTitle: '确认{action}合同',
          confirmTip: '合同 {contractNo} 将执行「{action}」，原因：{basis}。该操作不可撤销，留痕将记录原因。',
          confirmAction: '确认{action}'
        },
        recordModal: {
          title: '草稿重录',
          confirm: '确认重录',
          tip: '合同 {contractNo} 同号重录：版本 +1、「需更新」清零、冻结集取订单现值重新定格；四字段整组替换，空＝未录入。',
          partyAPlaceholder: '选填，至多 200 字（甲方主体）',
          partyBPlaceholder: '选填，至多 200 字（乙方主体）',
          projectScopePlaceholder: '选填，至多 2000 字（项目范围）',
          paymentPlanPlaceholder: '选填，至多 2000 字（付款计划文本）',
          basisPlaceholder: '必填，至多 1000 字'
        },
        success: {
          advance: '合同已推进',
          fail: '合同已旁落「签署失败或过期」',
          withdraw: '合同已撤回',
          void: '合同已作废',
          sign: '签署位已落定',
          record: '草稿已重录'
        }
      },
      providerAccount: {
        title: '供应商账号',
        detailTitle: '供应商账号详情',
        back: '返回供应商账号',
        noPermission: '当前账号无权查看供应商账号（缺少 admin:aiplatform:provider-account:read 权限）',
        loadErrorTitle: '供应商账号加载失败',
        detail: '详情',
        detailTabs: {
          overview: '概览',
          alerts: '余额提醒'
        },
        detailSection: {
          basic: '账号资料',
          balance: '余额字段'
        },
        detailAction: {
          traces: '变更留痕'
        },
        updatedAt: '更新时间',
        providerKey: '供应商账号键',
        vendor: '归一供应商',
        baseUrl: '接入地址',
        apiKeyMasked: 'apiKey（掩码）',
        enabled: '状态',
        enabledOn: '启用',
        enabledOff: '停用',
        lastWrite: '最近写者',
        more: '操作',
        edit: '编辑',
        remove: '删除',
        traces: '留痕',
        tracesDrawer: {
          title: '供应商账号变更留痕',
          empty: '暂无变更留痕',
          notConfigured: '未配置',
          createTag: '创建',
          deleteTag: '删除',
          rollback: '回滚',
          rollbackTip: '按该次变更前旧值打开编辑表单——apiKey 留痕只有掩码，须重输全量新值',
          field: {
            vendor: '归一供应商',
            baseUrl: '接入地址',
            apiKey: 'apiKey（掩码）',
            enabled: '启用态'
          }
        },
        create: '创建供应商账号',
        pull: '拉取清单',
        catalogDrawer: {
          title: '远端模型清单对照',
          providerLine: '供应商账号 {providerKey}',
          pulledAt: '拉取时刻',
          modelId: '模型 ID',
          name: '展示名',
          status: '上游状态',
          statusActive: '活跃',
          domain: '领域',
          inputModalities: '输入模态',
          inputModalitiesPlaceholder: '输入模态（预填，可增删/自定义）',
          tracked: '库内配置',
          suggestTag: '建议入库',
          ingestColumn: '入库（勾选＋语义键）',
          configKeyPlaceholder: '语义键，如 doubao-flagship',
          ingest: '入库所选（{count}）',
          ingestSuccess: '已入库 {count} 个配置',
          staleTitle: '已过时配置（库内指向远端已无）',
          staleHint: '升模型版本或改配置指向后自然消除',
          errorState: '拉取失败——上游错误已透传提示，可重试',
          retry: '重新拉取',
          empty: '远端无模型条目'
        },
        confirm: {
          delete: '删除供应商账号',
          deleteTip: '供应商账号 {providerKey} 将被删除（留痕跨行存活）；仍被模型配置或候选行引用时将被拒绝，先删除或改挂其下配置。'
        },
        form: {
          createTitle: '创建供应商账号',
          updateTitle: '编辑供应商账号',
          createConfirm: '确认创建',
          updateConfirm: '确认保存',
          providerKey: '供应商账号键',
          providerKeyPlaceholder: '协议路由前缀，如 volcengine',
          vendor: '归一供应商',
          vendorCreatePlaceholder: '选填；留空＝同供应商账号键（同供应商多账号同填，如 deepseek）',
          vendorUpdatePlaceholder: '留空＝保持现值（当前：{vendor}）；填新值＝切换归一',
          baseUrl: '接入地址',
          baseUrlPlaceholder: '必填，如 https://ark.cn-beijing.volces.com/api/v3',
          apiKey: 'apiKey',
          apiKeyCreatePlaceholder: '选填全量值；留空＝暂不配置',
          apiKeyUpdatePlaceholder: '留空＝保持现值；填全量新值＝换 key',
          enabled: '启用供应商账号',
          effectTip: '换 key / 换地址即时生效，无需重启；读面只出掩码（尾 4 位）。'
        },
        success: {
          create: '供应商账号已创建',
          update: '供应商账号已保存',
          delete: '供应商账号已删除'
        },
        balance: {
          setThreshold: '设阈值',
          columns: {
            queryable: '余额查询',
            queryableOn: '可查',
            queryableOff: '不可查',
            amount: '余额',
            unqueried: '未查询',
            notQueryable: '不可查',
            available: '可用性',
            availableOn: '可用',
            availableOff: '不可用',
            threshold: '余额阈值',
            status: '余额状态',
            low: '低余额',
            red: '标红',
            checkedAt: '查询时间',
            yuan: '元'
          },
          toolbar: {
            refresh: '立即查询余额',
            refreshSuccess: '余额已刷新',
            traces: '设置留痕'
          },
          alert: {
            title: '余额告警',
            unconfiguredEmail: '未配置收件邮箱',
            balanceLabel: '余额',
            thresholdLabel: '阈值',
            checkedAtLabel: '查询时间'
          },
          settings: {
            title: '余额告警收件邮箱',
            currentEmail: '当前收件邮箱',
            notConfigured: '未配置',
            operator: '操作者',
            updatedAt: '更新时间',
            placeholder: '告警收件邮箱',
            save: '保存',
            clear: '清空',
            saved: '收件邮箱已保存',
            cleared: '收件邮箱已清空',
            tip: '留空保存＝清空，只提示不发邮件；格式非法或缺少操作者头由后端返回原文。'
          },
          thresholdModal: {
            title: '设置余额阈值',
            provider: '供应商账号',
            threshold: '阈值（元）',
            placeholder: '大于 0 的金额，最多两位小数',
            confirm: '保存阈值',
            success: '余额阈值已保存',
            tip: '阈值须大于 0，入库两位小数；回执刷新该行并重读告警。'
          },
          tracesDrawer: {
            title: '余额告警设置留痕',
            empty: '暂无设置变更留痕',
            providerKey: '账号',
            change: '变更'
          }
        }
      },
      /** 能力配置域（#125——BFF #149 镜像 aiplatform #708：两能力卡片＋候选队列编排＋编排留痕）。 */
      capabilityConfig: {
        title: '能力配置',
        detailTitle: '能力配置详情',
        back: '返回能力配置',
        loadErrorTitle: '能力配置加载失败',
        notFoundTitle: '能力配置不存在',
        notFoundTip: '未找到能力键「{capabilityKey}」对应的能力配置。',
        detail: '详情',
        detailTabs: {
          candidates: '候选队列',
          traces: '编排留痕'
        },
        noPermission: '当前账号无权查看能力配置（缺少 admin:aiplatform:capability-config:read 权限）',
        queueHint: '优先级升序，小者先；首位即首选；含停用行。',
        refresh: '刷新队列',
        refreshSuccess: '队列已刷新',
        traces: '编排留痕',
        create: '新增候选',
        columns: {
          displayName: '能力名称',
          capabilityKey: '能力键',
          candidateCount: '候选数',
          primaryCandidate: '首选候选',
          priority: '优先级',
          providerKey: '账号键',
          vendor: '归一供应商',
          baseUrl: '接入地址',
          apiKeyMasked: '掩码 key',
          enabled: '启停',
          lastWrite: '写者',
          updatedAt: '更新时间'
        },
        enabledOn: '启用',
        enabledOff: '停用',
        primaryTag: '首选',
        edit: '编辑',
        remove: '删除',
        empty: '暂无候选，新增候选后按优先级升序生效。',
        confirm: {
          delete: '删除候选',
          deleteTip: '确认删除「{displayName}」队列中的候选 {providerKey}（优先级 {priority}）？后续候选将顺移补位。'
        },
        form: {
          createTitle: '新增候选',
          updateTitle: '编辑候选',
          createConfirm: '确认新增',
          updateConfirm: '确认保存',
          providerKey: '账号键',
          providerKeyPlaceholder: '必填，供应商账号键，如 deepseek（先建供应商账号行）',
          providerKeyUpdatePlaceholder: '留空＝保持当前账号键（{providerKey}）',
          priority: '优先级',
          priorityCreatePlaceholder: '留空＝追加队尾',
          priorityUpdatePlaceholder: '留空＝保持当前队列序（{priority}）',
          priorityCreateTip: '留空＝追加队尾；填 1..队尾+1＝插位（既有候选顺移）。',
          priorityUpdateTip: '留空＝保持当前队列序；填目标队列序＝移动（区间候选顺移补位）。',
          enabled: '启停',
          enabledCreateTip: '缺省启用；停用行保留在队列中如实呈现。',
          enabledUpdateTip: '预填现值；按开关值提交（启用/停用）。'
        },
        success: {
          create: '候选已新增',
          update: '候选已保存',
          delete: '候选已删除'
        },
        tracesDrawer: {
          title: '编排留痕',
          capabilityLine: '{displayName}（{capabilityKey}）',
          empty: '暂无编排留痕',
          nullValue: '—',
          createTag: '新增',
          deleteTag: '删除',
          field: {
            priority: '优先级',
            providerKey: '账号键',
            enabled: '启停'
          }
        }
      },
      /** 审核计数域（#126——BFF #157 镜像 aiplatform #715：weekly-counts 单读口，按周与类型聚合计数）。 */
      safetyRecord: {
        noPermission: '当前账号无权查看审核计数（缺少 admin:aiplatform:safety-record:read 权限）',
        title: '审核计数',
        filter: {
          type: '审核类型',
          typePlaceholder: '全部类型（不筛选）',
          timeRange: '时间窗'
        },
        typeEnum: {
          inputBlocked: '用户的话被挡下',
          outputFiltered: '回答或图片被拦',
          overLimitRetry: '超限后不带审核重发',
          unsupportedVendor: '供应商不支持所以没审核'
        },
        table: {
          title: '按周计数',
          weekStart: '周起始日',
          type: '审核类型',
          count: '次数'
        },
        empty: '暂无审核计数数据'
      },
      modelConfig: {
        title: '模型配置',
        detailTitle: '模型配置详情',
        back: '返回模型配置',
        noPermission: '当前账号无权查看模型配置（缺少 admin:aiplatform:model-config:read 权限）',
        loadErrorTitle: '模型配置加载失败',
        deletedTitle: '配置已删除',
        deletedTip: '配置已删除；可在下方变更留痕中按旧值回滚重建。',
        detail: '详情',
        updatedAt: '更新时间',
        detailTabs: {
          overview: '概览',
          candidates: '候选队列',
          candidateTraces: '编排留痕',
          traces: '变更留痕'
        },
        configKey: '语义键',
        providerKey: '所属供应商账号',
        modelName: '实际模型名',
        displayName: '显示名',
        displayNameFallback: '未设显示名，回落语义键展示',
        enabled: '状态',
        enabledOn: '启用',
        enabledOff: '停用',
        thinkingEnabled: '深度思考',
        thinkingOn: '开',
        thinkingOff: '关',
        inputModalities: '输入模态',
        inputModalitiesEmpty: '未填',
        lastWrite: '最近写者',
        more: '操作',
        edit: '编辑',
        remove: '删除',
        candidates: '候选',
        traces: '留痕',
        tracesDrawer: {
          title: '配置变更留痕',
          empty: '暂无变更留痕',
          nullValue: '（无）',
          createTag: '创建',
          deleteTag: '删除',
          rollback: '回滚',
          rollbackTip: '按该次变更前旧值打开预填表单：行在＝编辑保存，行已删＝按旧值重建；提交即一次新变更',
          field: {
            providerKey: '所属供应商账号',
            modelName: '实际模型名',
            displayName: '显示名',
            enabled: '启用态',
            thinkingEnabled: '深度思考',
            inputModalities: '输入模态'
          }
        },
        candidatesDrawer: {
          title: '候选队列',
          configLine: '模型配置 {configKey}',
          queueTab: '队列',
          tracesTab: '留痕',
          queueHint: '队列序小者先、主备＝前两名；空队列时配置行现列即隐式首选候选。',
          priority: '队列序',
          primaryTag: '主',
          backupTag: '备',
          providerKey: '供应商账号',
          modelName: '实际模型名',
          enabled: '状态',
          enabledOn: '启用',
          enabledOff: '停用',
          lastWrite: '最近写者',
          create: '新增候选',
          edit: '编辑',
          remove: '删除',
          confirm: {
            delete: '删除候选',
            deleteTip: '候选 {providerKey} × {modelName} 将出队列（后续候选顺移补位）；最后一个候选不可删——整队下线请改用配置停用。'
          },
          form: {
            createTitle: '新增候选',
            updateTitle: '编辑候选',
            createConfirm: '确认新增',
            updateConfirm: '确认保存',
            providerKey: '供应商账号',
            providerKeyPlaceholder: '必填，供应商账号键，如 deepseek-2（先建供应商账号行）',
            modelName: '实际模型名',
            modelNamePlaceholder: '必填，供应商账号侧 Model ID；供应商账号×模型名在队列内唯一',
            priority: '队列序',
            priorityPlaceholder: '选填，正整数',
            priorityCreateTip: '留空＝追加队尾；填 1..队尾+1＝插位（既有候选顺移）。',
            priorityUpdateTip: '留空＝原地不动；填目标队列序＝移动（区间候选顺移补位）。',
            enabled: '启用候选',
            enabledTip: '停用＝读面剔除不参队；与配置行启停正交。'
          },
          tracesDrawer: {
            empty: '暂无编排留痕',
            nullValue: '（无）',
            createTag: '新增',
            deleteTag: '删除',
            field: {
              priority: '队列序',
              providerKey: '供应商账号',
              modelName: '实际模型名',
              enabled: '启用态'
            }
          },
          success: {
            create: '候选已入队',
            update: '候选已保存',
            delete: '候选已删除'
          }
        },
        create: '创建配置',
        confirm: {
          delete: '删除配置',
          deleteTip: '配置 {configKey} 将被删除（留痕跨行存活）；仍被智能体配置绑定时将被拒绝，先改绑或清空绑定。临时下线请改用停用。'
        },
        form: {
          createTitle: '创建配置',
          updateTitle: '编辑配置',
          createConfirm: '确认创建',
          updateConfirm: '确认保存',
          configKey: '语义键',
          configKeyPlaceholder: '必填，运营短名，如 flash / pro',
          providerKey: '所属供应商账号',
          providerKeyPlaceholder: '必填，如 volcengine（先建供应商账号再挂配置）',
          providerKeyTip: '先建供应商账号再挂配置；换供应商账号只改此处指向，全部绑定自动跟上。',
          modelName: '实际模型名',
          modelNamePlaceholder: '必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615',
          displayName: '显示名',
          displayNamePlaceholder: '选填；留空＝清空显示名，回落语义键展示',
          displayNameTip: '留空即清空（非保持现值）；升模型版本只改实际模型名，语义键与绑定不动。',
          enabled: '启用配置',
          disableTip: '停用配置不可作新绑定，既有引用保留；临时下线用停用不删行。',
          thinkingEnabled: '深度思考',
          thinkingTip: '缺省关＝不拖慢首 token；开态影响首轮延迟/质量/token，细测后按配置开启，改完下一轮生效。',
          inputModalities: '输入模态',
          inputModalitiesPlaceholder: '选择或输入模态标签（可自定义），如 text / image',
          inputModalitiesTip: '空＝未填（当作不支持看图）；清空保存显式提交 [] 清除现值，未修改保存提交当前数组。'
        },
        success: {
          create: '配置已创建',
          update: '配置已保存',
          delete: '配置已删除'
        }
      },
      /** 数据标注页（#102——知识线 sediment-drafts 5 端点；行字段/抽屉文案独立成段）。 */
      sedimentDraft: {
        title: '标注队列',
        noPermission: '当前账号无权查看数据标注（缺少 admin:aiplatform:sediment-draft:read 权限）',
        filterTitle: '标注队列检索',
        detailTitle: '草稿详情',
        basic: '基本信息',
        id: '草稿柄',
        kind: '类别',
        draftTitle: '标题',
        summary: '摘要',
        slot: '来源槽位',
        projectId: '来源项目',
        projectName: '项目名',
        runId: '来源 Run',
        sourceProjectName: '来源项目名',
        sourceVersionNo: '来源版本',
        sourceCommitHash: '来源提交',
        sourceSentence: '来源原句',
        scanVerdict: '扫描判定',
        status: '状态',
        createdAt: '创建时刻',
        detail: '详情',
        content: '正文全文',
        payload: '扩展载荷',
        payloadEmpty: '暂无扩展载荷（一期恒空面）',
        trace: {
          title: '终态留痕',
          operator: '审核操作者',
          reviewedAt: '落定时刻',
          rejectReason: '拒绝理由',
          pending: '待审'
        },
        kindLabel: {
          case: '需求案例',
          module: '功能模块',
          rule: '业务规则'
        },
        slotLabel: {
          main: '主智能体',
          executor: 'run 执行体',
          refinement: '事后提炼'
        },
        statusEnum: {
          inflight: '在途',
          activated: '已激活',
          rejected: '已拒绝'
        },
        verdict: {
          safe: '安全',
          caution: '注意'
        },
        finding: {
          title: '扫描发现',
          empty: '无发现',
          patternId: '模式',
          severity: '严重度',
          category: '类别',
          location: '位置',
          description: '说明'
        },
        filter: {
          keyword: '关键字',
          keywordPlaceholder: '标题包含匹配',
          projectIdPlaceholder: '选择来源项目（可搜索）',
          kindPlaceholder: '全部类别',
          statusPlaceholder: '在途（缺省）／清空看全部'
        },
        action: {
          activate: '激活',
          reject: '拒绝',
          relabel: '改标签'
        },
        confirm: {
          target: '目标：{title}',
          activate: '激活草稿',
          activateTip: '激活＝人审采纳：在途翻已激活＋操作者留痕，正文原样升格为知识素材（不改稿、不可逆）；未审核草稿不参与检索，素材检索命中以升格落地为准。'
        },
        success: {
          activate: '已激活——已升格为知识素材，检索命中以升格落地为准',
          reject: '已拒绝（终态留档）',
          relabel: '已改标签为 {kind}'
        },
        rejectModal: {
          title: '拒绝草稿',
          reason: '拒绝理由',
          reasonPlaceholder: '终态留档可查——拒绝须有据（必填）',
          confirm: '拒绝'
        },
        relabelModal: {
          title: '改标签',
          kind: '目标类别',
          kindPlaceholder: '选择目标类别',
          sameKind: '当前类别即所选——同类别为幂等 no-op（无需提交）',
          confirm: '改标签'
        }
      },
      timeBandRule: {
        title: '时段规则',
        filterTitle: '时段规则检索',
        id: '行 ID',
        provider: 'Provider',
        band: '时段带',
        dayMask: '星期口径',
        window: '窗口（UTC）',
        effectiveFrom: '生效起点',
        effectiveTo: '生效止点',
        operator: '操作者',
        current: '当前',
        /** 改窗/停用确认共用的目标对账行（通道＋版本起点插值）。 */
        target: '目标：{provider} · 版本起点 {effectiveFrom}',
        /** 回执行「敞口生效中」tag（effectiveTo null 行——开行/改窗回执共用）。 */
        receiptOpen: '敞口生效中',
        action: {
          open: '开行',
          rewindow: '改窗',
          deactivate: '停用'
        },
        bandEnum: {
          peak: '峰',
          valley: '谷'
        },
        weekday: {
          mon: '周一',
          tue: '周二',
          wed: '周三',
          thu: '周四',
          fri: '周五',
          sat: '周六',
          sun: '周日'
        },
        form: {
          providerPlaceholder: '通道匹配键，如 deepseek',
          providerRequired: '请输入通道匹配键',
          effectiveFrom: '生效起点（可空＝即时）',
          effectiveFromPlaceholder: '缺省＝即时生效；未来时点＝预发布',
          windowsLabel: '时段窗口（一单 N 窗口＝一个规则版本）',
          addWindow: '添加窗口',
          removeWindow: '移除',
          windowBand: '时段带',
          windowStart: '起（UTC，含）',
          windowEnd: '止（UTC，不含）',
          crossMidnightHint: '窗不跨午夜（v1 不支持）——22:00–02:00 请拆两行提交：22:00–24:00 ＋ 00:00–02:00',
          windowIncomplete: '每个窗口须填齐：时段带／至少一天／起止时刻，且起点早于终点'
        },
        openModal: {
          title: '开行时段规则',
          confirm: '确认开行',
          receiptTitle: '开行回执（新版本全部行）',
          receiptOpened: '新开行',
          receiptNote: '一单 N 窗口＝一个规则版本；预发布版本在生效起点前不生效',
          done: '完成'
        },
        rewindowModal: {
          title: '原子改窗',
          tip: '新版本窗口清单＝整版本替换：被关版本的全部窗口不再延续；被关行保留原操作者',
          versionTruncated: '该通道规则行数达分页上界（100），被关版本预填可能不完整——整版本替换语义下缺窗即丢窗，已阻断提交。请先清理历史版本或联系管理员。',
          confirm: '确认改窗',
          receiptTitle: '改窗回执（同事务关旧版本、开新版本）',
          receiptClosed: '已关行（保留原操作者）',
          receiptOpened: '新开行',
          receiptNote: '被关行 effectiveTo＝新版本起点；新版本窗口自起点生效',
          done: '完成'
        },
        confirm: {
          deactivate: '停用时段规则',
          deactivateTip: '即时关当前版本全部行、不接新行——此后该通道 ts 无窗口命中＝不归带；对未生效的预发布版本停用＝钳到自身起点成空区间'
        },
        success: {
          opened: '开行成功',
          rewindowed: '改窗成功',
          deactivated: '时段规则已停用'
        }
      }
    }
  },
  form: {
    required: '不能为空',
    userName: {
      required: '请输入用户名',
      invalid: '用户名格式不正确'
    },
    phone: {
      required: '请输入手机号',
      invalid: '手机号格式不正确'
    },
    pwd: {
      required: '请输入密码',
      invalid: '密码格式不正确，6-18位字符，包含字母、数字、下划线'
    },
    confirmPwd: {
      required: '请输入确认密码',
      invalid: '两次输入密码不一致'
    },
    code: {
      required: '请输入验证码',
      invalid: '验证码格式不正确'
    },
    email: {
      required: '请输入邮箱',
      invalid: '邮箱格式不正确'
    }
  },
  dropdown: {
    closeCurrent: '关闭',
    closeOther: '关闭其它',
    closeLeft: '关闭左侧',
    closeRight: '关闭右侧',
    closeAll: '关闭所有',
    pin: '固定标签',
    unpin: '取消固定'
  },
  icon: {
    themeConfig: '主题配置',
    themeSchema: '主题模式',
    lang: '切换语言',
    fullscreen: '全屏',
    fullscreenExit: '退出全屏',
    reload: '刷新页面',
    collapse: '折叠菜单',
    expand: '展开菜单',
    pin: '固定',
    unpin: '取消固定'
  },
  datatable: {
    itemCount: '共 {total} 条',
    fixed: {
      left: '左固定',
      right: '右固定',
      unFixed: '取消固定'
    }
  }
};

export default local;
