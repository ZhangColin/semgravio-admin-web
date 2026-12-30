const local: App.I18n.Schema = {
  system: {
    title: 'Semgravio',
    updateTitle: 'System Version Update Notification',
    updateContent: 'A new version of the system has been detected. Do you want to refresh the page immediately?',
    updateConfirm: 'Refresh immediately',
    updateCancel: 'Later'
  },
  common: {
    action: 'Action',
    add: 'Add',
    addSuccess: 'Add Success',
    back: 'Back',
    backToHome: 'Back to home',
    batchDelete: 'Batch Delete',
    cancel: 'Cancel',
    close: 'Close',
    check: 'Check',
    selectAll: 'Select All',
    expandColumn: 'Expand Column',
    columnSetting: 'Column Setting',
    config: 'Config',
    confirm: 'Confirm',
    delete: 'Delete',
    deleteSuccess: 'Delete Success',
    confirmDelete: 'Are you sure you want to delete?',
    edit: 'Edit',
    warning: 'Warning',
    error: 'Error',
    index: 'Index',
    keywordSearch: 'Please enter keyword',
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    lookForward: 'Coming soon',
    modify: 'Modify',
    modifySuccess: 'Modify Success',
    noData: 'No Data',
    operate: 'Operate',
    pleaseCheckValue: 'Please check whether the value is valid',
    refresh: 'Refresh',
    reset: 'Reset',
    search: 'Search',
    switch: 'Switch',
    tip: 'Tip',
    trigger: 'Trigger',
    update: 'Update',
    updateSuccess: 'Update Success',
    userCenter: 'User Center',
    yesOrNo: {
      yes: 'Yes',
      no: 'No'
    }
  },
  request: {
    logout: 'Logout user after request failed',
    logoutMsg: 'User status is invalid, please log in again',
    logoutWithModal: 'Pop up modal after request failed and then log out user',
    logoutWithModalMsg: 'User status is invalid, please log in again',
    refreshToken: 'The requested token has expired, refresh the token',
    tokenExpired: 'The requested token has expired'
  },
  theme: {
    themeDrawerTitle: 'Theme Configuration',
    tabs: {
      appearance: 'Appearance',
      layout: 'Layout',
      general: 'General',
      preset: 'Preset'
    },
    appearance: {
      themeSchema: {
        title: 'Theme Schema',
        light: 'Light',
        dark: 'Dark',
        auto: 'Follow System'
      },
      grayscale: 'Grayscale',
      colourWeakness: 'Colour Weakness',
      themeColor: {
        title: 'Theme Color',
        primary: 'Primary',
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        error: 'Error',
        followPrimary: 'Follow Primary'
      },
      themeRadius: {
        title: 'Theme Radius'
      },
      recommendColor: 'Apply Recommended Color Algorithm',
      recommendColorDesc: 'The recommended color algorithm refers to',
      preset: {
        title: 'Theme Presets',
        apply: 'Apply',
        applySuccess: 'Preset applied successfully',
        default: {
          name: 'Default Preset',
          desc: 'Default theme preset with balanced settings'
        },
        dark: {
          name: 'Dark Preset',
          desc: 'Dark theme preset for night time usage'
        },
        compact: {
          name: 'Compact Preset',
          desc: 'Compact layout preset for small screens'
        },
        azir: {
          name: "Azir's Preset",
          desc: 'It is a cold and elegant preset that Azir likes'
        }
      }
    },
    layout: {
      layoutMode: {
        title: 'Layout Mode',
        vertical: 'Vertical Mode',
        horizontal: 'Horizontal Mode',
        'vertical-mix': 'Vertical Mix Mode',
        'vertical-hybrid-header-first': 'Left Hybrid Header-First',
        'top-hybrid-sidebar-first': 'Top-Hybrid Sidebar-First',
        'top-hybrid-header-first': 'Top-Hybrid Header-First',
        vertical_detail: 'Vertical menu layout, with the menu on the left and content on the right.',
        'vertical-mix_detail':
          'Vertical mix-menu layout, with the primary menu on the dark left side and the secondary menu on the lighter left side.',
        'vertical-hybrid-header-first_detail':
          'Left hybrid layout, with the primary menu at the top, the secondary menu on the dark left side, and the tertiary menu on the lighter left side.',
        horizontal_detail: 'Horizontal menu layout, with the menu at the top and content below.',
        'top-hybrid-sidebar-first_detail':
          'Top hybrid layout, with the primary menu on the left and the secondary menu at the top.',
        'top-hybrid-header-first_detail':
          'Top hybrid layout, with the primary menu at the top and the secondary menu on the left.'
      },
      tab: {
        title: 'Tab Settings',
        visible: 'Tab Visible',
        cache: 'Tag Bar Info Cache',
        cacheTip: 'Keep the tab bar information after leaving the page',
        height: 'Tab Height',
        mode: {
          title: 'Tab Mode',
          slider: 'Slider',
          chrome: 'Chrome',
          button: 'Button'
        },
        closeByMiddleClick: 'Close Tab by Middle Click',
        closeByMiddleClickTip: 'Enable closing tabs by clicking with the middle mouse button'
      },
      header: {
        title: 'Header Settings',
        height: 'Header Height',
        breadcrumb: {
          visible: 'Breadcrumb Visible',
          showIcon: 'Breadcrumb Icon Visible'
        }
      },
      sider: {
        title: 'Sider Settings',
        inverted: 'Dark Sider',
        width: 'Sider Width',
        collapsedWidth: 'Sider Collapsed Width',
        mixWidth: 'Mix Sider Width',
        mixCollapsedWidth: 'Mix Sider Collapse Width',
        mixChildMenuWidth: 'Mix Child Menu Width',
        autoSelectFirstMenu: 'Auto Select First Submenu',
        autoSelectFirstMenuTip:
          'When a first-level menu is clicked, the first submenu is automatically selected and navigated to the deepest level'
      },
      footer: {
        title: 'Footer Settings',
        visible: 'Footer Visible',
        fixed: 'Fixed Footer',
        height: 'Footer Height',
        right: 'Right Footer'
      },
      content: {
        title: 'Content Area Settings',
        scrollMode: {
          title: 'Scroll Mode',
          tip: 'The theme scroll only scrolls the main part, the outer scroll can carry the header and footer together',
          wrapper: 'Wrapper',
          content: 'Content'
        },
        page: {
          animate: 'Page Animate',
          mode: {
            title: 'Page Animate Mode',
            fade: 'Fade',
            'fade-slide': 'Slide',
            'fade-bottom': 'Fade Zoom',
            'fade-scale': 'Fade Scale',
            'zoom-fade': 'Zoom Fade',
            'zoom-out': 'Zoom Out',
            none: 'None'
          }
        },
        fixedHeaderAndTab: 'Fixed Header And Tab'
      }
    },
    general: {
      title: 'General Settings',
      watermark: {
        title: 'Watermark Settings',
        visible: 'Watermark Full Screen Visible',
        text: 'Custom Watermark Text',
        enableUserName: 'Enable User Name Watermark',
        enableTime: 'Show Current Time',
        timeFormat: 'Time Format'
      },
      multilingual: {
        title: 'Multilingual Settings',
        visible: 'Display multilingual button'
      },
      globalSearch: {
        title: 'Global Search Settings',
        visible: 'Display GlobalSearch button'
      }
    },
    configOperation: {
      copyConfig: 'Copy Config',
      copySuccessMsg: 'Copy Success, Please replace the variable "themeSettings" in "src/theme/settings.ts"',
      resetConfig: 'Reset Config',
      resetSuccessMsg: 'Reset Success'
    }
  },
  route: {
    login: 'Login',
    403: 'No Permission',
    404: 'Page Not Found',
    500: 'Server Error',
    'iframe-page': 'Iframe',
    workbench: 'Workbench',
    manage: 'System',
    manage_user: 'User Manage',
    manage_role: 'Role Manage',
    manage_menu: 'Menu Manage',
    app: 'App Management',
    app_list: 'Apps',
    payment: 'Payment',
    payment_stats: 'Stats Overview',
    payment_order: 'Payment Orders',
    payment_refund: 'Refund Orders',
    payment_channel: 'Channel',
    payment_channel_log: 'Channel Logs',
    payment_operation: 'Operation Logs',
    account: 'Accounts',
    account_list: 'Account List',
    aiplatform: 'AI Platform',
    aiplatform_operation: 'Operations',
    aiplatform_finance: 'Finance & Cost',
    aiplatform_content: 'Content & Knowledge',
    aiplatform_config: 'Platform Config',
    aiplatform_observability: 'Observability & Governance',
    aiplatform_order: 'Orders',
    aiplatform_project: 'Projects',
    aiplatform_workspace: 'Sandboxes',
    aiplatform_cost: 'Cost Center',
    aiplatform_price: 'Price Entries',
    aiplatform_price_entry: 'Price Entries',
    aiplatform_material: 'Knowledge Materials',
    aiplatform_skill: 'Skill Management',
    aiplatform_agent: 'Agent',
    aiplatform_agent_config: 'Agent Config',
    aiplatform_capability: 'Capability',
    aiplatform_capability_config: 'Capability Config',
    aiplatform_contract: 'Contracts',
    aiplatform_model: 'Models',
    aiplatform_provider: 'Provider Accounts',
    aiplatform_provider_account: 'Provider Accounts',
    aiplatform_model_config: 'Model Configs',
    aiplatform_sediment: 'Sediment',
    aiplatform_sediment_draft: 'Data Annotation',
    aiplatform_resource: 'Resources',
    aiplatform_knowledge: 'Knowledge Observation',
    aiplatform_run: 'Generation',
    aiplatform_run_records: 'Generation Stats',
    aiplatform_safety: 'Safety',
    aiplatform_safety_record: 'Moderation Counts',
    aiplatform_user: 'Users',
    aiplatform_billing: 'Balance & Ledger'
  },
  page: {
    login: {
      common: {
        loginOrRegister: 'Login / Register',
        userNamePlaceholder: 'Please enter user name',
        phonePlaceholder: 'Please enter phone number',
        codePlaceholder: 'Please enter verification code',
        passwordPlaceholder: 'Please enter password',
        confirmPasswordPlaceholder: 'Please enter password again',
        codeLogin: 'Verification code login',
        confirm: 'Confirm',
        back: 'Back',
        validateSuccess: 'Verification passed',
        loginSuccess: 'Login successfully',
        welcomeBack: 'Welcome back, {userName} !'
      },
      pwdLogin: {
        title: 'Password Login',
        rememberMe: 'Remember me',
        forgetPassword: 'Forget password?',
        register: 'Register',
        otherAccountLogin: 'Other Account Login',
        otherLoginMode: 'Other Login Mode',
        superAdmin: 'Super Admin',
        admin: 'Admin',
        user: 'User'
      },
      codeLogin: {
        title: 'Verification Code Login',
        getCode: 'Get verification code',
        reGetCode: 'Reacquire after {time}s',
        sendCodeSuccess: 'Verification code sent successfully',
        imageCodePlaceholder: 'Please enter image verification code'
      },
      register: {
        title: 'Register',
        agreement: 'I have read and agree to',
        protocol: '《User Agreement》',
        policy: '《Privacy Policy》'
      },
      resetPwd: {
        title: 'Reset Password'
      },
      bindWeChat: {
        title: 'Bind WeChat'
      }
    },
    workbench: {
      title: 'Workbench',
      generatedAt: 'Data generated at',
      loadError: 'Failed to load workbench data',
      entry: 'View all',
      empty: 'No pending items',
      degradedTitle: 'Source unavailable (degraded)',
      quick: {
        title: 'Quick entries',
        user: 'Platform Users',
        project: 'Projects',
        billing: 'Billing & Ledger',
        order: 'Orders',
        contract: 'Contracts',
        providerAccount: 'Provider Accounts',
        resource: 'Resources'
      },
      error: {
        httpStatus: 'HTTP status',
        code: 'Business code',
        message: 'Message'
      },
      block: {
        pendingPaymentVouchers: 'Pending payment vouchers',
        pendingSedimentDrafts: 'Pending sediment drafts',
        providerBalanceAlerts: 'Provider balance alerts',
        resourceAnomalies: 'Resource anomalies',
        keepRunningStartingProjects: 'Keep-running starting projects',
        inProgressContractsOrders: 'In-progress contracts / orders',
        contracts: 'In-progress contracts',
        orders: 'In-progress orders'
      },
      resource: {
        unsampled: 'Not sampled',
        sampledAt: 'Sampled at',
        orphanContainer: 'Orphan containers',
        orphanVolume: 'Orphan volumes',
        lostWorkspace: 'Lost workspaces'
      },
      field: {
        project: 'Project',
        owner: 'Owner',
        status: 'Status',
        containerStatus: 'Container status',
        contractNo: 'Contract No.',
        orderId: 'Order ID',
        amount: 'Amount',
        payable: 'Payable',
        nodeName: 'Node',
        submittedAt: 'Submitted at',
        createdAt: 'Created at',
        balance: 'Balance',
        threshold: 'Threshold',
        checkedAt: 'Checked at',
        low: 'Low balance',
        red: 'Flagged'
      }
    },
    manage: {
      common: {
        status: {
          enable: 'Enable',
          disable: 'Disable'
        },
        enableSuccess: 'Enabled',
        disableSuccess: 'Disabled',
        batchDeleteSuccess: 'Deleted {count} item(s)',
        batchDeletePartial: '{success} succeeded, {fail} failed'
      },
      role: {
        title: 'Role List',
        roleName: 'Role Name',
        roleCode: 'Role Code',
        roleStatus: 'Role Status',
        roleDesc: 'Role Description',
        menuAuth: 'Menu Auth',
        buttonAuth: 'Button Auth',
        order: 'Order',
        keyword: 'Keyword',
        assignMenu: 'Assign Menu',
        assignPermission: 'Assign Permission',
        superAdminCodeLocked: 'Super admin code cannot be modified',
        roleNameLengthRule: 'Name length cannot exceed 50',
        roleCodeRule: 'Code must start with a letter; only letters, digits, underscores (≤50)',
        defaultHome: 'Default Home',
        homePlaceholder: 'Landing page route name (optional)',
        noMenuToAssign: 'No menus to assign',
        form: {
          roleName: 'Please enter role name',
          roleCode: 'Please enter role code',
          roleStatus: 'Please select role status',
          roleDesc: 'Please enter description',
          order: 'Smaller number comes first',
          keyword: 'Name / Code / Desc'
        },
        addRole: 'Add Role',
        editRole: 'Edit Role'
      },
      user: {
        title: 'User List',
        userName: 'User Name',
        userGender: 'Gender',
        nickName: 'Nick Name',
        userPhone: 'Phone Number',
        userEmail: 'Email',
        userStatus: 'User Status',
        userRole: 'User Role',
        password: 'Password',
        createdAt: 'Created At',
        keyword: 'Keyword',
        resetPwd: 'Reset Password',
        assignRole: 'Assign Role',
        userNameRule: '4-20 letters, digits or underscores',
        pwdRule: '8-20 chars, must include letter + digit',
        noRoleToAssign: 'No roles to assign',
        newPassword: 'New Password',
        confirmPassword: 'Confirm New Password',
        form: {
          userName: 'Please enter user name',
          userGender: 'Please select gender',
          nickName: 'Please enter nick name',
          userPhone: 'Please enter phone number',
          userEmail: 'Please enter email',
          userStatus: 'Please select status',
          userRole: 'Please select user role',
          password: '8-20 chars, must include letter + digit',
          keyword: 'Username / Nickname',
          confirmPassword: 'Please enter the new password again'
        },
        addUser: 'Add User',
        editUser: 'Edit User',
        gender: {
          male: 'Male',
          female: 'Female'
        }
      },
      menu: {
        home: 'Home',
        title: 'Menu List',
        id: 'ID',
        parentId: 'Parent ID',
        menuType: 'Menu Type',
        menuName: 'Menu Name',
        routeName: 'Route Name',
        routePath: 'Route Path',
        pathParam: 'Path Param',
        layout: 'Layout Component',
        page: 'Page Component',
        i18nKey: 'I18n Key',
        icon: 'Icon',
        localIcon: 'Local Icon',
        iconTypeTitle: 'Icon Type',
        order: 'Order',
        constant: 'Constant',
        keepAlive: 'Keep Alive',
        href: 'Href',
        hideInMenu: 'Hide In Menu',
        activeMenu: 'Active Menu',
        multiTab: 'Multi Tab',
        fixedIndexInTab: 'Fixed Index In Tab',
        query: 'Query Params',
        button: 'Button',
        buttonCode: 'Button Code',
        buttonDesc: 'Button Desc',
        menuStatus: 'Menu Status',
        routePathAuto: 'Auto-generated from route name',
        i18nKeyAuto: 'Auto-generated from route name',
        form: {
          home: 'Please select home',
          menuType: 'Please select menu type',
          menuName: 'Please enter menu name',
          routeName: 'Please enter route name',
          routePath: 'Please enter route path',
          pathParam: 'Please enter path param',
          page: 'Please select page component',
          layout: 'Please select layout component',
          i18nKey: 'Please enter i18n key',
          icon: 'Please enter icon',
          localIcon: 'Please select local icon',
          order: 'Please enter order',
          keepAlive: 'Please select whether to cache route',
          href: 'Please enter href',
          hideInMenu: 'Please select whether to hide menu',
          activeMenu: 'Please select route name of the highlighted menu',
          multiTab: 'Please select whether to support multiple tabs',
          fixedInTab: 'Please select whether to fix in the tab',
          fixedIndexInTab: 'Please enter the index fixed in the tab',
          queryKey: 'Please enter route parameter Key',
          queryValue: 'Please enter route parameter Value',
          button: 'Please select whether it is a button',
          buttonCode: 'Please enter button code',
          buttonDesc: 'Please enter button description',
          menuStatus: 'Please select menu status'
        },
        addMenu: 'Add Menu',
        editMenu: 'Edit Menu',
        addChildMenu: 'Add Child Menu',
        updateSuccess: 'Update successful, refresh the page for navigation to take effect',
        addSuccess: 'Added successfully, refresh the page for navigation to take effect',
        type: {
          directory: 'Directory',
          menu: 'Menu'
        },
        iconType: {
          iconify: 'Iconify Icon',
          local: 'Local Icon'
        }
      },
      app: {
        title: 'App List',
        appCode: 'App Code',
        appName: 'App Name',
        description: 'Description',
        status: 'Status',
        createdAt: 'Created At',
        updatedAt: 'Updated At',
        keyword: 'Keyword',
        detail: 'Detail',
        createApp: 'Create App',
        deleteApp: 'Delete App',
        apiKey: 'API Key',
        apiSecret: 'API Secret',
        ssoClient: 'SSO Client',
        clientId: 'Client ID',
        redirectUris: 'Redirect URIs',
        postLogoutRedirectUris: 'Post-Logout Redirect URIs',
        scopes: 'Scopes',
        grants: 'Grants',
        ssoConfig: 'SSO Config',
        saveSsoConfig: 'Save Config',
        uriRequired: 'Redirect URIs and post-logout redirect URIs must not be empty',
        uriPlaceholder: 'Enter a full URI',
        notGenerated: 'Not Generated',
        generateSecret: 'Generate Secret',
        resetSecret: 'Reset Secret',
        provisionSso: 'Provision SSO',
        resetSsoSecret: 'Reset Secret',
        ssoNotProvisioned: 'SSO Not Provisioned',
        ssoNotProvisionedHint: 'Provisioning generates a stable Client ID and reveals the Client Secret only once.',
        save: 'Save',
        basicInfo: 'Basic Info',
        secretModal: {
          title: 'Secret Generated',
          description: 'This secret will only be displayed once. Please copy and save it securely.'
        },
        resetSecretConfirm: {
          title: 'Reset API Secret',
          content: 'This will invalidate the existing secret immediately. All calls using the old secret will fail. Continue?'
        },
        resetSsoSecretConfirm: {
          title: 'Reset Secret',
          content: 'This will invalidate the existing client_secret immediately. All integrations using the old secret will fail. The Client ID stays the same. Continue?'
        },
        ssoEnableSuccess: 'SSO enabled',
        ssoDisableSuccess: 'SSO disabled',
        appCodeRule: '4-64 lowercase letters, digits or hyphens',
        appNameLengthRule: 'Name length cannot exceed 128',
        appDescriptionLengthRule: 'Description length cannot exceed 512',
        copy: 'Copy',
        copySuccess: 'Copied',
        masked: 'Generated (Masked)',
        form: {
          appCode: 'Please enter app code',
          appName: 'Please enter app name',
          description: 'Please enter description',
          keyword: 'App name/code'
        }
      },
      permission: {
        module: {
          user: 'User',
          role: 'Role',
          menu: 'Menu',
          permission: 'Permission'
        },
        noPermissionToAssign: 'No permissions to assign'
      }
    },
    payment: {
      stats: {
        refresh: 'Refresh',
        states: {
          loadFailed: 'Load failed',
          noData: 'No data'
        },
        overview: {
          title: 'Payment Overview',
          paymentCount: 'Payment Count',
          paymentAmount: 'Payment Amount',
          refundCount: 'Refund Count',
          refundAmount: 'Refund Amount',
          successRate: 'Payment Success Rate',
          netAmount: 'Net Amount'
        },
        statusDistribution: {
          title: 'Order Status Distribution',
          paymentStatus: 'Payment Status',
          refundStatus: 'Refund Status',
          refundBacklog: 'Refund Pending Audit',
          backlogCount: 'orders',
          backlogAmount: 'backlog amount'
        },
        gatewayHealth: {
          title: 'Gateway Health',
          bankInterface: 'Bank Interface',
          totalCount: 'Total Calls',
          successCount: 'Success Count',
          successRate: 'Success Rate',
          avgExecutionTimeMs: 'Avg. Latency (ms)',
          returnCodes: 'Return Codes'
        },
        operationsAudit: {
          title: 'Audit Stats',
          totalAudits: 'Total Audits',
          auditCount: 'Audit Count',
          approvedCount: 'Approved',
          rejectedCount: 'Rejected',
          approvalRate: 'Approval Rate',
          avgDuration: 'Avg. Audit Duration (min)',
          auditor: 'Auditor'
        },
        byBusinessSystem: {
          title: 'By Business System',
          paymentCount: 'Payment Count',
          refundCount: 'Refund Count'
        },
        byChannel: {
          title: 'By Channel',
          byPayMode: 'By Pay Mode',
          byAccessType: 'By Access Type',
          paymentCount: 'Payment Count'
        },
        anomalies: {
          title: 'Anomalies',
          longPending: 'Long-Pending Payments',
          longRefunding: 'Long-Refunding Refunds',
          recentFailure: 'Recent Failures',
          count: 'orders',
          healthy: 'No anomalies'
        },
        operationsActivity: {
          title: 'Operator Activity'
        }
      },
      order: {
        title: 'Payment Orders',
        paymentOrderNo: 'Payment Order No.',
        businessOrderNo: 'Business Order No.',
        businessSystemName: 'Business System',
        status: 'Status',
        amount: 'Amount',
        amountRange: 'Amount Range',
        amountMin: 'Min (CNY)',
        amountMax: 'Max (CNY)',
        payMode: 'Pay Mode',
        accessType: 'Access Type',
        paymentChannel: 'Payment Channel',
        paidAt: 'Paid At',
        createdAt: 'Created At',
        moreFilters: 'More Filters',
        detail: 'Detail',
        basicInfo: 'Basic Info',
        lifecycle: 'Lifecycle',
        resendNotification: 'Resend Notification',
        resendConfirm: {
          title: 'Resend Notification',
          content: 'This will resend the payment result notification to the business system (delivery only, order status unchanged). Continue?'
        },
        resendSuccess: 'Notification resend submitted',
        form: {
          paymentOrderNo: 'Enter payment order no.',
          businessOrderNo: 'Enter business order no.',
          businessSystemName: 'Enter business system name',
          status: 'Select status',
          payMode: 'Select pay mode',
          accessType: 'Select access type',
          paymentChannel: 'Select payment channel',
          createdAt: 'Select created-at range',
          paidAt: 'Select paid-at range'
        }
      },
      refund: {
        title: 'Refund Orders',
        refundOrderNo: 'Refund Order No.',
        paymentOrderNo: 'Payment Order No.',
        businessOrderNo: 'Business Order No.',
        businessSystemName: 'Business System',
        status: 'Status',
        refundAmount: 'Refund Amount',
        refundAmountRange: 'Refund Amount Range',
        refundAmountMin: 'Min (CNY)',
        refundAmountMax: 'Max (CNY)',
        auditType: 'Audit Type',
        auditor: 'Auditor',
        auditorId: 'Auditor ID',
        createdAt: 'Created At',
        moreFilters: 'More Filters',
        detail: 'Detail',
        basicInfo: 'Basic Info',
        lifecycle: 'Lifecycle',
        resendNotification: 'Resend Notification',
        resendConfirm: {
          title: 'Resend Notification',
          content: 'This will resend the refund result notification to the business system (delivery only, order status unchanged). Continue?'
        },
        resendSuccess: 'Notification resend submitted',
        audit: 'Audit',
        auditTitle: 'Refund Audit',
        auditDecision: 'Decision',
        auditApprove: 'Approve',
        auditReject: 'Reject',
        auditReason: 'Remark',
        auditReasonPlaceholder: 'Enter remark (required when rejecting)',
        auditReasonRequired: 'Remark is required when rejecting',
        auditReasonMax: 'Remark cannot exceed 512 characters',
        auditSuccess: 'Refund audit submitted',
        form: {
          refundOrderNo: 'Enter refund order no.',
          paymentOrderNo: 'Enter payment order no.',
          businessOrderNo: 'Enter business order no.',
          businessSystemName: 'Enter business system name',
          status: 'Select status',
          auditType: 'Select audit type',
          auditorId: 'Enter auditor ID',
          createdAt: 'Select created-at range'
        }
      },
      channelLog: {
        title: 'Channel Interaction Logs',
        paymentOrderNo: 'Payment Order No.',
        refundOrderNo: 'Refund Order No.',
        logType: 'Log Type',
        httpStatus: 'HTTP Status',
        errorMessage: 'Error Message',
        success: 'Result',
        createdAt: 'Created At',
        moreFilters: 'More Filters',
        form: {
          paymentOrderNo: 'Enter payment order no.',
          refundOrderNo: 'Enter refund order no.',
          logType: 'Select log type',
          bankInterface: 'Enter bank interface',
          success: 'Select result',
          returnCode: 'Enter return code',
          createdAt: 'Select created-at range'
        }
      },
      operation: {
        title: 'Order Operation Logs',
        targetType: 'Target Type',
        targetNo: 'Target No.',
        operation: 'Operation',
        operatorSystem: 'Source System',
        result: 'Result',
        createdAt: 'Created At',
        moreFilters: 'More Filters',
        form: {
          targetType: 'Select target type',
          targetNo: 'Enter target no.',
          operation: 'Select operation',
          operatorId: 'Enter operator ID',
          operatorSystem: 'Enter source system',
          result: 'Enter result',
          createdAt: 'Select created-at range'
        }
      },
      enum: {
        paymentStatus: {
          pending: 'Pending',
          paid: 'Paid',
          failed: 'Failed',
          cancelled: 'Cancelled',
          expired: 'Expired'
        },
        payMode: {
          wechat: 'WeChat',
          alipay: 'Alipay',
          unionpay: 'UnionPay'
        },
        accessType: {
          app: 'App',
          wechatOa: 'WeChat OA',
          alipayLife: 'Alipay Life',
          miniProgram: 'Mini Program'
        },
        paymentChannel: {
          icbc: 'ICBC'
        },
        refundStatus: {
          pending: 'Pending',
          rejected: 'Rejected',
          approved: 'Approved',
          refunding: 'Refunding',
          success: 'Success',
          failed: 'Failed'
        },
        auditType: {
          auto: 'Auto',
          manual: 'Manual'
        },
        logType: {
          paymentRequest: 'Payment Request',
          paymentQuery: 'Payment Query',
          paymentCancel: 'Payment Cancel',
          refundRequest: 'Refund Request',
          refundQuery: 'Refund Query',
          paymentCallback: 'Payment Callback'
        },
        operationType: {
          auditApprove: 'Audit Approve',
          auditReject: 'Audit Reject',
          notifyResend: 'Notify Resend'
        },
        operationTargetType: {
          payment: 'Payment',
          refund: 'Refund'
        }
      },
      lifecycle: {
        success: 'Success',
        fail: 'Fail',
        unknown: 'Unknown',
        executionTime: 'Duration',
        returnCode: 'Return Code',
        returnMsg: 'Return Message',
        bankInterface: 'Bank Interface',
        operator: 'Operator',
        remark: 'Remark',
        performer: 'Performer',
        detail: 'Detail',
        noEvents: 'No lifecycle events'
      }
    },
    account: {
      title: 'Platform Accounts',
      detailTitle: 'Account Detail',
      userId: 'User ID',
      nickname: 'Nickname',
      email: 'Email',
      phone: 'Phone',
      status: 'Status',
      locked: 'Locked',
      detail: 'View',
      more: 'Actions',
      form: {
        email: 'Email (fuzzy)',
        phone: 'Phone (fuzzy)',
        userId: 'User ID (exact)',
        status: 'Status',
        locked: 'Locked',
        createdRange: 'Registered at'
      },
      statusEnum: {
        active: 'Active',
        disabled: 'Disabled',
        locked: 'Locked',
        unlocked: 'Unlocked'
      },
      banner: {
        active: 'Active',
        locked: 'Active · System Locked',
        disabled: 'Disabled',
        disabledLocked: 'Disabled · System Locked'
      },
      action: {
        disable: 'Disable',
        activate: 'Activate',
        unlock: 'Unlock',
        revoke: 'Force Logout'
      },
      confirm: {
        target: 'Account {name} ({userId})',
        activate: 'Activate this account?',
        unlock: 'Release the system lock on this account?',
        revoke: 'Revoke all sessions of this account?'
      },
      disableModal: {
        title: 'Disable Account',
        tip: 'Account {name} will be disabled; all sessions expire immediately.',
        reasonPlaceholder: 'Reason (required)',
        confirm: 'Confirm'
      },
      success: {
        disabled: 'Disabled — all sessions revoked',
        activated: 'Activated — user must sign in again',
        unlocked: 'System lock released',
        revoked: 'All sessions revoked'
      }
    },
    aiplatform: {
      billing: {
        title: 'Balance & Ledger',
        noPermission: 'This account cannot view balance & ledger (missing admin:aiplatform:billing:read)',
        tab: {
          pools: 'Balance Pools',
          actions: 'Operation Records',
          params: 'Billing Params'
        },
        pools: {
          filterTitle: 'Balance Pool Filters',
          listTitle: 'Balance Pools',
          kind: 'Pool Type',
          kindAccount: 'Account Pool',
          kindProject: 'Project Pool',
          keyword: 'Keyword',
          keywordPlaceholder: 'Display name / login identifier / project name',
          poolId: 'Pool ID',
          account: 'Account',
          project: 'Project',
          balance: 'Balance (CNY)',
          currency: 'Currency',
          operate: 'Actions',
          viewEntries: 'View Entries',
          empty: 'No balance pools'
        },
        entries: {
          title: 'Ledger Entries',
          poolId: 'Pool ID',
          balance: 'Pool Balance',
          kindFilter: 'Kind',
          kindPlaceholder: 'All kinds',
          kindIn: 'Credit',
          kindDeduct: 'Deduction',
          kindAdjust: 'Adjustment',
          createdAt: 'Time',
          kindName: 'Kind',
          sourceName: 'Source',
          amount: 'Amount',
          balanceAfter: 'Balance After',
          account: 'Account',
          project: 'Project',
          note: 'Note',
          operator: 'Operator',
          empty: 'No ledger entries'
        },
        actions: {
          filterTitle: 'Operation Record Filters',
          listTitle: 'Operation Records',
          actionType: 'Action Type',
          actionTypePlaceholder: 'All action types',
          typeGrant: 'Grant',
          typeManualTopup: 'Manual Top-up',
          typeAdjust: 'Balance Adjustment',
          typeDeductionSource: 'Deduction Source Change',
          createdAt: 'Time',
          actionTypeName: 'Action Type',
          account: 'Account',
          project: 'Project',
          amount: 'Amount',
          balanceBefore: 'Balance Before',
          balanceAfter: 'Balance After',
          detail: 'Detail',
          operator: 'Operator',
          empty: 'No operation records'
        },
        params: {
          title: 'Billing Params',
          listTitle: 'Billing Params',
          edit: 'Edit Param',
          paramKey: 'Param Key',
          paramValue: 'Param Value',
          operator: 'Last Operator',
          updatedAt: 'Updated At',
          empty: 'No billing params',
          modalTitle: 'Confirm Billing Param Change',
          modalTip: 'High-risk operation: changing a billing param takes effect platform-wide immediately; verify the param and new value.',
          paramKeyLabel: 'Param Item',
          paramKeyPlaceholder: 'Select a param item',
          paramValueLabel: 'New Value',
          paramValuePlaceholder: 'Enter a positive number (dimensionless)',
          currentValue: 'Current Value',
          reason: 'Reason',
          reasonPlaceholder: 'Required, explain why this change is made',
          confirm: 'Confirm Change',
          success: 'Billing param updated'
        }
      },
      user: {
        title: 'Platform Users',
        listTitle: 'Platform Users',
        detailTitle: 'User Detail',
        back: 'Back to Users',
        noPermission: 'No permission to view platform users (missing admin:aiplatform:user:read)',
        loadErrorTitle: 'Failed to load user detail',
        keyword: 'Keyword',
        keywordPlaceholder: 'Display name / Login identifier',
        displayName: 'Display Name',
        loginIdentifiers: 'Login Identifiers',
        accountId: 'Account ID',
        createdAt: 'Registered At',
        balance: 'Balance (CNY)',
        projectCount: 'Projects',
        activeProjectCount: 'Active Projects',
        archivedProjectCount: 'Archived Projects',
        language: 'Language',
        detail: 'View',
        empty: 'No platform users',
        provider: {
          oidc: 'OIDC',
          email: 'Email',
          phone: 'Phone'
        },
        tab: {
          overview: 'Overview',
          billing: 'Balance & Entries',
          actions: 'Action Records',
          projects: 'Projects'
        },
        entries: {
          createdAt: 'Time',
          kindName: 'Type',
          sourceName: 'Source',
          amount: 'Amount',
          balanceAfter: 'Balance After',
          projectName: 'Project',
          note: 'Note',
          operator: 'Operator',
          empty: 'No entries'
        },
        actions: {
          createdAt: 'Time',
          actionTypeName: 'Action',
          amount: 'Amount',
          balanceBefore: 'Balance Before',
          balanceAfter: 'Balance After',
          detail: 'Detail',
          operator: 'Operator',
          empty: 'No action records',
          detailReason: 'Reason',
          detailReceivedAmount: 'Received Amount',
          detailReceivedAt: 'Received At',
          detailEvidence: 'Evidence'
        },
        projects: {
          empty: 'No projects'
        },
        action: {
          grant: 'Grant',
          manualTopup: 'Manual Top-up',
          adjust: 'Balance Adjust'
        },
        receipt: {
          title: 'Latest Action Receipt',
          actionId: 'Action ID',
          actionType: 'Action Type',
          entryId: 'Entry ID',
          poolId: 'Pool ID',
          balanceAfter: 'Balance After'
        },
        modal: {
          grantTitle: 'Confirm Grant',
          grantTip: 'High-risk action: the grant credits the user account pool immediately. Verify the amount and note before submitting.',
          grantAmount: 'Grant Amount (CNY)',
          grantAmountPlaceholder: 'Positive amount, up to 2 decimals',
          grantNotePlaceholder: 'Required, e.g. welcome credit purpose',
          manualTopupTitle: 'Confirm Manual Top-up',
          manualTopupTip: 'High-risk action: the manual top-up credits the user account pool immediately. Verify the amount, received time and evidence.',
          receivedAmount: 'Received Amount (CNY)',
          receivedAmountPlaceholder: 'Positive amount, up to 2 decimals',
          receivedAt: 'Received At',
          evidence: 'Evidence',
          evidencePlaceholder: 'Required, e.g. bank receipt no. or transfer remark',
          manualTopupNote: 'Note / Reason',
          manualTopupNotePlaceholder: 'Required, e.g. transfer purpose',
          adjustTitle: 'Confirm Balance Adjustment',
          adjustTip: 'High-risk action: the adjustment changes the user account pool balance directly (may go negative). Verify the signed amount and reason.',
          delta: 'Adjustment Amount (CNY)',
          deltaPlaceholder: 'Signed non-zero: positive credits/refunds, negative recovers',
          reason: 'Reason',
          reasonPlaceholder: 'Required; recorded on entries and action traces',
          note: 'Note',
          confirmGrant: 'Confirm Grant',
          confirmManualTopup: 'Confirm Top-up',
          confirmAdjust: 'Confirm Adjust'
        },
        success: {
          grant: 'Grant succeeded',
          manualTopup: 'Manual top-up recorded',
          adjust: 'Balance adjusted'
        }
      },
      order: {
        title: 'Order Management',
        detailTitle: 'Order Detail',
        back: 'Back to Orders',
        noPermission: 'You do not have permission to view orders (missing admin:aiplatform:order:read)',
        loadErrorTitle: 'Failed to load order detail',
        orderId: 'Order ID',
        projectId: 'Project ID',
        projectName: 'Project',
        owner: 'Owner',
        ownerAccountId: 'Owner Account',
        ownerGuest: 'Guest',
        status: 'Status',
        deliverableType: 'Type',
        amount: 'Amount',
        createdAt: 'Created At',
        quotedAt: 'Quoted At',
        detail: 'View',
        more: 'Actions',
        form: {
          status: 'Status (multi-select)',
          createdRange: 'Created At',
          keyword: 'Keyword',
          keywordPlaceholder: 'Project name / owner display name',
          orderId: 'Order ID (exact)'
        },
        statusEnum: {
          pendingQuote: 'Pending Quote',
          quoted: 'Quoted',
          paid: 'Paid',
          archived: 'Archived',
          cancelled: 'Cancelled'
        },
        drawer: {
          tabs: {
            basic: 'Basic Info'
          },
          priceHistory: 'Price History',
          prdSnapshot: 'PRD Snapshot',
          confirmedVersionNo: 'Confirmed Version',
          prdVersionNo: 'PRD Version',
          demoVersionNo: 'Demo Version',
          scopeDeliverables: 'Scope · Deliverables',
          scopeAcceptance: 'Scope · Acceptance',
          scopeTimeline: 'Scope · Timeline',
          priceAmount: 'Amount',
          priceNote: 'Note',
          priceOperator: 'Operator',
          priceAt: 'Time',
          paidAt: 'Paid At',
          archivedAt: 'Archived At',
          archiveOperator: 'Archive Operator',
          cancelledAt: 'Cancelled At',
          cancelReason: 'Cancel Reason',
          cancelOperator: 'Cancel Operator',
          downloadPackage: 'Download Source Package'
        },
        action: {
          quote: 'Quote',
          requote: 'Re-quote',
          scope: 'Enter Scope',
          cancel: 'Cancel Order',
          retryArchive: 'Retry Archive',
          createContract: 'Create Contract'
        },
        scopeModal: {
          title: 'Enter Order Scope',
          tip: 'Whole-group replacement of all three sections (no partial submit): blank clears that section. Used as the working draft for the contract frozen set.',
          deliverablesPlaceholder: 'Deliverables (blank to clear)',
          acceptancePlaceholder: 'Acceptance (blank to clear)',
          timelinePlaceholder: 'Timeline (blank to clear)',
          confirm: 'Submit Group'
        },
        quoteModal: {
          title: 'Submit Quote',
          requoteTitle: 'Update Quote',
          amount: 'Quote Amount (CNY)',
          note: 'Quote Note',
          amountPlaceholder: 'Enter quote amount',
          notePlaceholder: 'Optional, up to 1000 characters',
          confirm: 'Confirm Quote'
        },
        cancelModal: {
          title: 'Cancel Order',
          tip: 'Order {orderId} will be cancelled. This cannot be undone.',
          reasonPlaceholder: 'Cancel reason (required)',
          confirm: 'Confirm Cancel'
        },
        confirm: {
          retryArchive: 'Retry Archive',
          target: 'Order {orderId}'
        },
        createContractConfirm: {
          title: 'Create Contract',
          tip: 'A contract will be created for order {orderId} (frozen set taken from current order values; rejected by the server if an active contract exists or preconditions fail).'
        },
        success: {
          quoted: 'Quote submitted',
          scopeEntered: 'Order scope entered',
          cancelled: 'Order cancelled',
          retried: 'Archive retry triggered',
          downloaded: 'Source package downloaded',
          contractCreated: 'Contract created'
        }
      },
      payment: {
        tab: 'Payment Verification',
        pendingTitle: 'Pending Payment Verification List',
        pendingBack: 'Back to Workbench',
        pendingNoPermission: 'No permission to view the pending payment list (missing admin:aiplatform:payment:read)',
        pendingListTitle: 'Pending Payment Nodes',
        pendingEmpty: 'No pending payment nodes',
        pendingColumn: {
          orderId: 'Order No.',
          projectName: 'Project',
          owner: 'Owner',
          contractNo: 'Contract No.',
          nodeName: 'Payment Node',
          nodeId: 'Node ID',
          amount: 'Amount Due',
          settledAmount: 'Verified Received',
          remainingAmount: 'Remaining',
          voucherCount: 'Vouchers',
          submittedAt: 'Submitted At'
        },
        empty: 'No payment plan yet (created with the contract)',
        overview: 'Plan Overview',
        projectName: 'Project',
        owner: 'Owner',
        ownerGuest: 'Guest',
        contractNo: 'Contract No.',
        totalAmount: 'Plan Total',
        totalSettled: 'Total Verified Received',
        createdAt: 'Plan Created At',
        nodes: 'Payment Nodes',
        nodesEmpty: 'No payment nodes entered yet',
        node: {
          seq: 'Seq',
          name: 'Name',
          amount: 'Amount',
          remarkCode: 'Remark Code',
          kickoffGate: 'Kickoff Gate',
          kickoffGateTag: 'Kickoff Gate',
          status: 'Status',
          settledAmount: 'Verified Received',
          remainingAmount: 'Remaining',
          operate: 'Actions'
        },
        vouchers: 'Transfer Vouchers',
        vouchersEmpty: 'No transfer vouchers',
        voucher: {
          node: 'Node',
          fileName: 'File Name',
          size: 'Size',
          createdAt: 'Uploaded At',
          download: 'Download'
        },
        trails: 'Verification Trails',
        trailsEmpty: 'No verification trails',
        history: 'Historical Plans',
        historyRow: {
          contractNo: 'Contract No.',
          nodeCount: 'Nodes',
          totalAmount: 'Plan Total',
          totalSettled: 'Verified Received',
          createdAt: 'Created At'
        },
        action: {
          enterNodes: 'Enter Payment Nodes',
          reEnterNodes: 'Re-enter Payment Nodes',
          verify: 'Verify Receipt',
          reject: 'Reject'
        },
        nodesModal: {
          title: 'Enter Payment Nodes',
          tip: 'Whole-group replacement (no partial submit): sequence derived from list order, remark codes fixed from contract no.; re-entry after payment activity starts will be rejected by the server.',
          addRow: 'Add Node',
          namePlaceholder: 'e.g. Kickoff Payment',
          amountPlaceholder: 'Positive amount (CNY)',
          kickoffGate: 'Kickoff Gate',
          confirm: 'Submit Group'
        },
        verifyModal: {
          title: 'Verify Receipt',
          tip: 'Node turns received automatically when cumulative verified amount reaches the node amount (full-amount judgement is server-side); otherwise a trail is kept and the node returns to pending payment.',
          confirmTitle: 'Confirm Receipt Verification',
          confirmContent: 'Node "{name}" will be verified and recorded with actual amount ¥{amount}. Continue?',
          actualAmount: 'Actual Amount (CNY)',
          actualAmountPlaceholder: 'Enter actual amount',
          arrivedAt: 'Arrived At',
          voucherId: 'Linked Voucher',
          voucherIdPlaceholder: 'Optional (vouchers of this node)',
          channelRefNo: 'Channel Ref No.',
          channelRefNoPlaceholder: 'Optional',
          basis: 'Basis / Note',
          basisPlaceholder: 'Optional, up to 1000 characters',
          confirm: 'Confirm Verification'
        },
        rejectModal: {
          title: 'Reject Voucher',
          tip: 'Node {name} will be sent back to pending payment (user may re-upload); cumulative verified received stays unchanged.',
          basisPlaceholder: 'Required, up to 1000 characters',
          confirm: 'Confirm Rejection'
        },
        success: {
          nodesEntered: 'Payment nodes entered',
          verified: 'Verification recorded',
          rejected: 'Rejected',
          voucherDownloaded: 'Voucher downloaded'
        }
      },
      production: {
        tab: 'Production Handoff',
        empty: 'No production handoff yet (created by the system when kickoff conditions are met)',
        projectName: 'Project',
        status: 'Handoff Status',
        contact: 'Delivery Contact',
        nextStep: 'Next Step',
        progressNote: 'Progress Update',
        estimatedStartAt: 'Estimated Start',
        transitions: 'Action Timeline',
        systemCreated: 'System Created',
        needsUserSupplement: 'Needs User Supplement',
        supplementStateUnknown: 'Current state unavailable from this read model',
        supplementConfirm: {
          setTitle: 'Set Needs User Supplement',
          clearTitle: 'Clear Needs User Supplement',
          setTip: 'The customer-facing delivery status will be capped as needs user supplement. Discuss the required items in the conversation.',
          clearTip: 'The customer-facing delivery status will return to the production handoff state.'
        },
        action: {
          update: 'Update Info',
          advance: 'Start Production'
        },
        advanceConfirm: {
          title: 'Advance Production Handoff',
          tip: 'Move from pending scheduling to in production. The basis will be kept in the action timeline.',
          basisPlaceholder: 'Advance basis (required, up to 1000 characters)'
        },
        updateModal: {
          title: 'Update Production Handoff',
          tip: 'Whole-group replacement (no partial submit): blank fields are cleared; clearing estimated start returns to unscheduled. Basis is required for the audit trail.',
          contactPlaceholder: 'Delivery contact (blank to clear)',
          nextStepPlaceholder: 'Next step (blank to clear)',
          progressNotePlaceholder: 'Progress update (blank to clear)',
          estimatedStartAtPlaceholder: 'Estimated start (blank to clear)',
          basisPlaceholder: 'Basis (required, up to 1000 characters)',
          confirm: 'Update Group'
        },
        success: {
          updated: 'Production handoff updated',
          advanced: 'Advanced to in production',
          supplementSet: 'Needs user supplement set',
          supplementCleared: 'Needs user supplement cleared'
        }
      },
      project: {
        title: 'Projects',
        detailTitle: 'Project Detail',
        back: 'Back to Projects',
        noPermission: 'You do not have permission to view projects (missing admin:aiplatform:project:read)',
        loadErrorTitle: 'Failed to load project detail',
        projectId: 'Project ID',
        name: 'Project',
        owner: 'Owner',
        ownerAccountId: 'Owner Account',
        ownerGuest: 'Guest',
        type: 'Type',
        status: 'Status',
        containerStatus: 'Container Status',
        preview: 'Preview Link',
        previewOpen: 'Open Preview',
        previewCopy: 'Copy Link',
        previewCopied: 'Preview link copied',
        previewHibernatedHint: 'The project container is hibernated; the first preview open may wait for the container to start',
        previewNotGenerated: 'Not generated yet (no preview link)',
        archived: 'Archived',
        archivedYes: 'Yes',
        archivedNo: 'No',
        createdAt: 'Created At',
        updatedAt: 'Updated At',
        detail: 'Detail',
        /** One-click reclaim (#105): detail-page reclaim button — deletes the project together with its workspace, gated by project:reclaim code */
        reclaim: 'Reclaim Project',
        reclaimConfirm: {
          title: 'Reclaim Project',
          tip: 'Deletes the project together with its workspace: in-flight runs are stopped first, then the workspace is destroyed, then the project row is hard-deleted. Immediate on acceptance; irreversible'
        },
        /** Project detail tabs (query `tab`: overview／conversation／prd／versions／files／production／billing) */
        detailTabs: {
          overview: 'Overview',
          conversation: 'Conversation',
          prd: 'PRD',
          versions: 'Versions',
          files: 'Files',
          production: 'Production Handoff',
          billing: 'Billing'
        },
        /** Searchable platform-user select (project list owner filter and billing deduction-source form) */
        userSelect: {
          placeholder: 'Select platform user (searchable)',
          fallbackPlaceholder: 'Account ID (manual input; no user read permission)'
        },
        /** Searchable project select (#143: shared by material / sediment / knowledge filters) */
        projectSelect: {
          placeholder: 'Select project (searchable)',
          fallbackPlaceholder: 'Project ID (manual input; no project read permission)'
        },
        /** Container status six-tier filter labels (row display reads containerStatusName directly) */
        containerStatusEnum: {
          notGenerated: 'Not generated',
          starting: 'Starting',
          sealed: 'Sealed',
          hibernated: 'Hibernated',
          running: 'Running',
          error: 'Error'
        },
        /** Keep-running action records (GET /projects/{id}/keep-running-actions) */
        keepRunningActions: {
          title: 'Keep Running Action Records',
          empty: 'No keep running action records',
          actedAt: 'Acted At',
          action: 'Action',
          note: 'Note',
          operator: 'Operator'
        },
        /** Keep Running (#132): list column / tri-state filter / detail display and toggle action (write code project:write) */
        keepRunning: {
          column: 'Keep Running',
          label: 'Keep Running',
          off: 'Off',
          placeholder: '—',
          filter: {
            all: 'All',
            on: 'On',
            off: 'Off'
          },
          note: 'Keep Running Note',
          enabledAt: 'Keep Running Since',
          starting: 'Starting',
          startingHint: 'Wake-up is running in the background; check the sandbox detail for progress or failure reasons',
          enableAction: 'Enable Keep Running',
          disableAction: 'Disable Keep Running',
          modal: {
            title: 'Enable Keep Running',
            noteLabel: 'Note (optional, up to 200 characters)',
            notePlaceholder: 'Enter a reason or other note',
            confirm: 'Enable'
          },
          disableConfirm: {
            title: 'Disable Keep Running',
            tip: 'After disabling, the next scheduled scan will hibernate or seal this project as usual based on its idle time',
            confirm: 'Disable'
          },
          success: {
            enabled: 'Keep Running enabled',
            disabled: 'Keep Running disabled'
          }
        },
        form: {
          createdRange: 'Created At',
          keyword: 'Keyword',
          keywordPlaceholder: 'Project name / owner display name',
          containerStatus: 'Container Status',
          containerStatusPlaceholder: 'Container status (all)',
          projectId: 'Project ID (exact)'
        },
        statusEnum: {
          all: 'All',
          inProgress: 'In Progress',
          archived: 'Archived'
        },
        drawer: {
          workspaceId: 'Workspace ID',
          prdProducedAt: 'PRD Produced At',
          generatedAt: 'First Generated At',
          activeOrder: 'Open Order',
          latestOrder: 'Latest Order',
          noActiveOrder: 'No open order',
          noOrder: 'No orders yet',
          costSummary: 'Cost Summary',
          costUnpriced: 'Unpriced usage exists (cost incomplete)',
          costComplete: 'Cost complete',
          answered: 'Answered',
          pendingAnswer: 'Pending',
          questionOrdinal: 'Q#{n}',
          emptyConversation: 'No conversation records',
          payloadMissing: 'Payload missing',
          questionMultiple: 'Multiple choice',
          annotationSelect: 'Select',
          annotationCircle: 'Circle',
          annotationComment: 'Comment',
          quoteQuoted: 'Quoted',
          quoteRepriced: 'Repriced',
          quoteCopy: 'Copy order ID',
          quoteCopied: 'Order ID copied',
          quoteRepricedTip: 'Repricing is visible to the user immediately (the user will be notified)',
          prdUpdatedAt: 'PRD Updated At',
          prdEmpty: 'No PRD yet',
          versionNo: 'Version',
          versionCommit: 'Commit',
          versionSubject: 'Subject',
          versionRunId: 'Build Run',
          versionCommittedAt: 'Committed At',
          versionCurrent: 'Current',
          versionConfirmed: 'Confirmed',
          versionRollbackFrom: 'Rollback From',
          runNone: 'None (rollback)',
          versionEmpty: 'No versions yet',
          closingCard: 'Closing Card',
          closingMissing: 'Closing card missing (no payload this run)',
          closingSummary: 'Summary',
          closingPrdChanged: 'PRD Changed',
          closingSystemChanged: 'System Changed',
          closingFiles: 'File Changes',
          closingDuration: 'Duration',
          closingSelfTest: 'Self-test',
          closingSelfTestItems: '{n} items',
          closingVersion: 'Version',
          durationH: '{n}h',
          durationM: '{n}m',
          durationS: '{n}s',
          downloadPackage: 'Download Package',
          filesEmpty: 'No delivered files',
          filesSelectHint: 'Select a file in the tree to view its content',
          previewUnavailable: 'Preview unavailable'
        },
        billing: {
          sourceAccount: 'Account Balance',
          sourceProject: 'Project Balance',
          pool: 'Project Balance Pool',
          poolEmpty: 'Not in any pool yet',
          source: 'Deduction Source',
          sourceEmpty: 'Not selected',
          sourceAccountLabel: 'Source Account',
          sourceSelectedAt: 'Source Selected At',
          paidState: 'Paid State',
          paid: 'Paid',
          trial: 'Trial',
          modifyTitle: 'Change Deduction Source',
          modifyHint: 'Account balance requires selecting an account via the searchable platform-user select below; changing the source does not move funds and requires confirmation',
          selectedAccount: 'Source Account',
          projectIdLabel: 'Project ID',
          newSource: 'New Deduction Source',
          modifySubmit: 'Change Deduction Source',
          confirmTitle: 'Confirm Deduction Source Change',
          confirmTip: 'Future deductions for this project will use the new source; the operator will be recorded',
          confirmSubmit: 'Confirm Change',
          success: 'Deduction source updated'
        },
        success: {
          downloaded: 'Package downloaded'
        }
      },
      workspace: {
        title: 'Sandbox Management',
        detailTitle: 'Sandbox Detail',
        workspaceId: 'Workspace ID',
        containerName: 'Container',
        networkName: 'Preview Network',
        kind: 'Env Type',
        status: 'Provisioning',
        provisionError: 'Provision Error',
        desiredState: 'Desired State',
        containerState: 'Container State',
        lastTouchAt: 'Last Touch',
        volumeSize: 'Volume Size',
        sealedAt: 'Sealed At',
        archivePath: 'Archive Path',
        archiveSize: 'Archive Size',
        createdAt: 'Created At',
        updatedAt: 'Updated At',
        detail: 'Detail',
        more: 'Actions',
        /** One-click reclaim (#105): drawer reclaim button + list lost-row "Confirm Reclaim" (rendered only when lostAt is non-null, gated by workspace:reclaim code) */
        reclaim: 'Reclaim Sandbox',
        reclaimLost: 'Confirm Reclaim',
        /** Owning project keep-running marker (#132) */
        keepRunning: 'Keep Running',
        form: {
          desiredPlaceholder: 'Desired state (all by default)',
          actualPlaceholder: 'Container state (all by default)',
          projectId: 'Project ID',
          projectIdPlaceholder: 'Project ID (exact)'
        },
        desiredEnum: {
          running: 'Running',
          hibernated: 'Hibernated',
          sealed: 'Sealed'
        },
        actualEnum: {
          running: 'Running',
          stopped: 'Stopped',
          absent: 'No container',
          unknown: 'Unknown'
        },
        /** Sampled container-state semantics (BFF #126): not-yet-sampled placeholder + freshness label */
        notSampled: 'Not sampled',
        sampledMinutesAgo: 'Sampled {n} min ago',
        sampledHoursAgo: 'Sampled {n} h ago',
        sampledAtTime: 'Sampled at {time}',
        /** Lost-in-registry marker (BFF #127/#104): non-null lostAt = project row deleted while physical resources remain */
        lostAt: 'Lost',
        lostMinutesAgo: 'Lost {n} min ago',
        lostHoursAgo: 'Lost {n} h ago',
        lostAtTime: 'Lost at {time}',
        drawer: {
          project: 'Project',
          projectId: 'Project ID',
          projectName: 'Project Name',
          projectArchived: 'Archived',
          projectArchivedYes: 'Yes',
          projectArchivedNo: 'No',
          noProject: 'No owning project (workspace predates project)',
          resources: 'Middleware Resources',
          resourcesEmpty: 'No middleware resources'
        },
        action: {
          wake: 'Wake',
          hibernate: 'Hibernate',
          rebuild: 'Rebuild',
          seal: 'Seal'
        },
        confirm: {
          wake: 'Wake Sandbox',
          wakeTip: 'Waits for readiness (sealed workspaces go through deep wake, may take minutes)',
          hibernate: 'Force Hibernate',
          hibernateTip: 'Deletes the container immediately, keeps the volume, sets desired state to hibernated',
          rebuild: 'Force Rebuild',
          rebuildTip: 'Kills the container and rebuilds idempotently (volume kept, data intact)',
          seal: 'Seal Sandbox',
          sealTip: 'Deletes container, archives the volume, then deletes it; wake to restore',
          reclaimTitle: 'Reclaim Sandbox',
          reclaimTip: 'Deletes only this sandbox (container/volume/registry row); the project remains. Immediate on acceptance; residue goes to the sweep channel',
          target: 'Container {containerName}'
        },
        success: {
          wake: 'Workspace woken',
          hibernate: 'Workspace hibernated',
          rebuild: 'Workspace rebuilt',
          seal: 'Workspace sealed'
        }
      },
      cost: {
        title: 'Cost Center',
        window: 'Time Window',
        windowRequired: 'Select a time window to query (half-open [from, to))',
        overview: 'Platform Token Usage Overview',
        byModel: 'By Model',
        byAgentKind: 'By Agent Kind',
        costBuckets: 'Cost by Currency',
        costBucketsEmpty: 'No priced cost yet (no usage, or all usage unpriced)',
        byBillingItem: 'By Billing Item',
        byBillingItemEmpty: 'No billing item usage in this window',
        billingItem: 'Billing Item',
        meteringUnit: 'Metering Unit',
        quantity: 'Quantity',
        byBucket: 'Cost by Bucket',
        byBucketEmpty: 'No bucket usage in this window',
        bucket: 'Bucket',
        bucketUnpriced: 'Unpriced',
        byModelCost: 'Cost by Model (by Time Band)',
        provider: 'Provider',
        model: 'Model',
        band: 'Time Band',
        /** Rendered when band/bandName are both null — the norm for rule-less channels and per-image rows (not "unconfigured"). */
        bandNone: 'No time band',
        tier: {
          input: 'Input',
          output: 'Output',
          cacheRead: 'Cache Read',
          cacheWrite: 'Cache Write',
          reasoning: 'Reasoning'
        },
        unpriced: {
          title: 'Unpriced Usage Alert',
          tip: 'Usage without an effective price in this window (quantity counts unpriced portions only, unit follows the billing item) — reprice in Price Entries; repricing only affects future events, historical costs do not drift',
          provider: 'Provider',
          model: 'Model',
          billingItem: 'Billing Item',
          quantity: 'Unpriced Quantity'
        },
        projects: {
          title: 'Project Costs (Cost Descending)',
          projectId: 'Project ID',
          projectName: 'Project Name',
          cost: 'Cost',
          pricing: 'Pricing',
          allUnpriced: 'All Unpriced',
          priced: 'Priced'
        },
        /** Keyword filter for project cost table (#144: project name contains) */
        filter: {
          keyword: 'Keyword',
          keywordPlaceholder: 'Project name contains'
        },
        drawer: {
          detailTitle: 'Project Cost Drill-down',
          unpricedTitle: 'Unpriced Billing Items',
          unpricedEmpty: 'Cost breakdown complete (no unpriced billing items)'
        },
        states: {
          noData: 'No data',
          loadFailed: 'Load failed'
        }
      },
      priceEntry: {
        title: 'Price Entries',
        tab: {
          list: 'Price Entries',
          timeBand: 'Time Band Rules'
        },
        id: 'Entry ID',
        provider: 'Provider',
        model: 'Model',
        billingItem: 'Billing Item',
        meteringUnit: 'Metering Unit',
        unitSize: 'Unit Size',
        band: 'Time Band',
        /** Rendered when band/bandName are both null — the norm for legacy, per-image and count-based rows (not "unconfigured"). */
        bandNone: 'No time band',
        unitPrice: 'Unit Price (per unitSize metering units)',
        /** In-column note: unit price is per unitSize metering units. */
        perUnit: 'per {unitSize} {meteringUnit}',
        currency: 'Currency',
        effectiveFrom: 'Effective From',
        effectiveTo: 'Effective To',
        operator: 'Operator',
        current: 'Current',
        /** Shared target reconciliation line for the reprice modal and deactivate confirm (matching-key quartet, band included). */
        target: 'Target: {provider} / {model} · {billingItemName} · {bandName}',
        action: {
          reprice: 'Reprice',
          deactivate: 'Deactivate'
        },
        form: {
          providerPlaceholder: 'Exact match, e.g. deepseek',
          modelPlaceholder: 'Exact match, e.g. deepseek-v4-flash'
        },
        repriceModal: {
          title: 'Atomic Reprice',
          unitPrice: 'Unit Price (per unitSize metering units)',
          unitPricePlaceholder: 'Plain decimal, e.g. 0.00000132',
          unitSize: 'Unit Size',
          unitSizePlaceholder: 'Leave blank to inherit; positive integer',
          unitSizeInvalid: 'Must be a positive integer (leave blank to inherit)',
          currency: 'Currency (ISO 4217)',
          effectiveFrom: 'Effective From',
          confirm: 'Confirm Reprice',
          receiptTitle: 'Reprice Receipt (closes one row and opens another in one transaction)',
          receiptClosed: 'Closed Row',
          receiptOpened: 'Opened Row',
          receiptOpen: 'Open-ended, effective',
          receiptNote: 'The new row prices from its effective time; before a pre-published start, the old price stays in effect',
          done: 'Done'
        },
        confirm: {
          deactivate: 'Deactivate Price Entry',
          deactivateTip: 'Closes the row immediately with no successor — subsequent usage of this key goes to the unpriced alert'
        },
        success: {
          repriced: 'Repriced',
          deactivated: 'Price entry deactivated'
        }
      },
      material: {
        title: 'Knowledge Materials',
        noPermission: 'Missing permission admin:aiplatform:material:read to view knowledge materials',
        detailTitle: 'Material Detail',
        id: 'Material ID',
        kind: 'Kind',
        materialTitle: 'Title',
        project: 'Source Project',
        projectId: 'Source Project ID',
        projectName: 'Source Project Name',
        status: 'Status',
        sunkAt: 'Sunk At',
        operator: 'Operator',
        detail: 'Detail',
        statusEnum: {
          enabled: 'Enabled',
          disabled: 'Disabled'
        },
        action: {
          disable: 'Disable',
          enable: 'Enable',
          delete: 'Delete'
        },
        form: {
          statusPlaceholder: 'Status (all by default)',
          sunkRange: 'Sunk Time Range',
          keyword: 'Keyword',
          keywordPlaceholder: 'Title contains',
          projectIdPlaceholder: 'Select source project (searchable)'
        },
        drawer: {
          content: 'Full Text (PRD)'
        },
        confirm: {
          target: 'Target: {title}',
          disable: 'Disable Material',
          disableTip: 'All chunks leave generation matching (reversible via Enable; re-sinking does not revive)',
          enable: 'Enable Material',
          enableTip: 'All chunks rejoin generation matching',
          delete: 'Delete Material',
          deleteTip: 'Governance removal of the registry row and all chunks; source project untouched, irreversible'
        },
        success: {
          disable: 'Material disabled',
          enable: 'Material enabled',
          delete: 'Material deleted'
        }
      },
      skill: {
        title: 'Skill Management',
        tab: {
          list: 'Skill List',
          assignment: 'Skill Assignment'
        },
        detailTitle: 'Skill Detail',
        back: 'Back to Skill Management',
        noPermission: 'No permission to view skill management (missing admin:aiplatform:skill:read)',
        loadErrorTitle: 'Failed to load skill',
        id: 'Skill Handle',
        name: 'Skill Name',
        description: 'Description',
        source: 'Source',
        sourcePackage: 'Source Package',
        version: 'Version',
        status: 'Status',
        operator: 'Last Operator',
        updateAvailable: 'Updatable',
        updatable: 'Updatable',
        detail: 'Detail',
        more: 'Actions',
        install: 'Install Skill',
        action: {
          disable: 'Disable',
          enable: 'Enable',
          uninstall: 'Uninstall',
          update: 'Update',
          traces: 'Traces'
        },
        drawer: {
          basic: 'Basic Info',
          frontmatter: 'Frontmatter Key-Values',
          frontmatterEmpty: '(no frontmatter)',
          content: 'SKILL.md Body',
          resources: 'scripts/ Resources'
        },
        /** Usage-count observability (#71): loadCount JSON-string three-state texts. */
        loadCount: 'Load Count',
        lastLoadedAt: 'Last Loaded',
        loadNever: 'Never loaded',
        loadBuiltinNa: 'N/A for built-in',
        installModal: {
          title: 'Install Skill',
          receiptTitle: 'Install Completed',
          receiptNote: '{count} skill(s) installed:',
          done: 'Done',
          confirm: 'Install',
          tip: 'Install = freeze the current HEAD snapshot (version = commit at install time); any repo-relative path segment matching an excluded segment is skipped.',
          repoUrl: 'Repository URL',
          repoUrlPlaceholder: 'git repository URL (https/ssh)',
          excludeDirs: 'Excluded Dir Segments',
          excludeDirsPlaceholder: 'Type a segment and press Enter (multiple allowed)'
        },
        updateModal: {
          title: 'Update Completed',
          done: 'Done',
          noOp: 'Remote unchanged, no trace written (idempotent — nothing changed)',
          updatedNote: 'Remote snapshot re-pulled and traced.',
          removed: 'Removed skills:',
          removedEmpty: 'None removed',
          terminal: 'All entries of this source package after update'
        },
        tracesDrawer: {
          title: 'Update Traces',
          empty: 'No update traces yet'
        },
        confirm: {
          target: 'Target: {name}',
          updateTarget: 'Source package: {sourcePackage}',
          disable: 'Disable Skill',
          disableTip: 'Leaves assembly candidacy (reversible via Enable)',
          enable: 'Enable Skill',
          enableTip: 'Restores assembly candidacy',
          uninstall: 'Uninstall Skill',
          uninstallTip: 'Library row deletion is irreversible; assignment-in-place is rejected (unbind first)',
          update: 'Update Skill Package',
          updateTip: 'Re-pulls the remote snapshot with trace; skills deleted remotely but still assigned reject the whole update'
        },
        success: {
          disable: 'Skill disabled',
          enable: 'Skill enabled',
          uninstall: 'Skill uninstalled'
        }
      },
      /** Skill assignment page (#68 — skill-line assignments 2 endpoints; row context columns reuse skill.* same-field keys). */
      skillAssignment: {
        title: 'Skill Assignment',
        slot: {
          main: 'Main Agent',
          executor: 'Run Executor'
        },
        empty: {
          description: 'No skills to assign — options are skills installed in Skill Management (built-in skills are not assignable)',
          action: 'Go to Skill Management'
        },
        save: 'Save Assignments',
        saved: 'Assignments saved for {slot}'
      },
      /** Agent config page (#69; #118 two agents, 13-field read model, 4-field full PUT, four edge points, tools; #127 23-field read/8-field full PUT/20-field traces/two-slot tools). */
      agentConfig: {
        title: 'Agent Config',
        detailTitle: 'Agent Config Detail',
        back: 'Back to Agent Configs',
        noPermission: 'No permission to view agent config (missing admin:aiplatform:agent-config:read)',
        notFoundTitle: 'Agent config not found',
        notFoundTip: 'Unknown config key: {agentKey}',
        detail: 'Detail',
        detailTabs: {
          config: 'Config',
          traces: 'Change Traces',
          edge: 'Edge Calls',
          tools: 'Tools'
        },
        list: {
          agentKey: 'Config Key',
          agentName: 'Name',
          modelConfigKey: 'Effective Model Config',
          systemPrompt: 'System Prompt',
          lastWrite: 'Last Write',
          updatedAt: 'Updated At'
        },
        tab: {
          tools: 'Tools',
          edge: 'Edge Calls'
        },
        agent: {
          main: 'Main Agent',
          executor: 'Run Executor'
        },
        edge: {
          naming: 'Project Naming',
          compaction: 'Context Compaction',
          classification: 'Entry Classification',
          refinement: 'Candidate Refinement'
        },
        edit: {
          systemPrompt: 'System Prompt',
          systemPromptPlaceholder: 'Empty = clear override and fall back to enum default',
          modelConfigKey: 'Model Config',
          modelConfigKeyPlaceholder: 'Select a model config; clear and save to fall back to enum default',
          configDisabled: 'Disabled',
          overridden: 'Overridden',
          defaultTag: 'Enum Default',
          edgeDefaultTag: 'Code Default',
          fallbackPrompt: 'Clearing override falls back to the enum default prompt',
          fallbackModel: 'Clearing override falls back to {model}',
          viewDefault: 'View default',
          clearOverride: 'Clear override',
          clearedOverride: 'Cleared "{field}" override; fell back to default',
          safetySection: 'Content Safety Check',
          safetyTip: 'On by default; turning it off applies to requirement discussions and post-generation chat. Clear override to fall back to on.',
          limitsSection: 'Generation Limits',
          limitsTip: 'Empty = clear override and use default; 0 = explicitly unlimited; positive = limit (integers only). Submitted in full on save.',
          fallbackLimit: 'Clearing override falls back to {value}',
          limitPlaceholder: 'Empty = default; 0 = unlimited',
          toolsSection: 'Enhancement Tool Switches (Stored)',
          toolsTip: 'Off removes the tool from main agent assembly; on restores it. Submitted with full config on save.',
          lastWrite: 'Last write: {name} · {time}',
          neverConfigured: 'Never configured',
          save: 'Save Config',
          saved: 'Config saved for "{agent}"'
        },
        traces: {
          title: 'Change History',
          empty: 'No change history',
          noVisibleChange: '(No visible value changes)',
          rollback: 'Rollback',
          rollbackTitle: 'Roll back this change',
          rollbackTip: 'Writes back the pre-change values — itself a new change that leaves a new trace.',
          rolledBack: 'Rolled back (old values written back)'
        },
        field: {
          systemPrompt: 'System Prompt',
          modelConfigKey: 'Model Config',
          webSearch: 'Web Search',
          fetchUrl: 'Fetch URL',
          safetyCheck: 'Content Safety Check',
          roundsLimit: 'Max Rounds',
          durationLimitMinutes: 'Duration Limit (min)',
          promptTokensLimit: 'Prompt Token Limit'
        },
        /** Trace value rendering: null = default-fallback state, booleans two-state, limit 0 = unlimited. */
        defaultValue: '(Default)',
        stateOn: 'On',
        stateOff: 'Off',
        limitUnlimited: 'Unlimited',
        tool: {
          name: 'Tool',
          kind: 'Kind',
          enabled: 'Mounted',
          description: 'Description',
          kindLabel: {
            skeleton: 'Skeleton',
            enhancement: 'Enhancement',
            builtin: 'Built-in'
          },
          stateOn: 'enabled',
          stateOff: 'disabled',
          toggled: '{tool} {state}'
        }
      },
      /** Reclaim receipt (#105 — BFF #129 mirroring aiplatform #490/ADR-0045; shared by the project/workspace reclaim endpoints' same-shape receipt). */
      reclaim: {
        receiptTitle: 'Reclaim Receipt',
        done: 'Got it',
        scope: 'Scope',
        scopeProject: 'Project (the project and its workspace are both deleted)',
        scopeWorkspace: 'Workspace (only this sandbox is deleted; the project remains)',
        projectId: 'Project ID',
        workspaceId: 'Workspace ID',
        runsStopped: 'In-flight runs stopped',
        yes: 'Yes',
        no: 'No',
        faces: 'Per-face results',
        face: {
          container: 'Container',
          volume: 'Volume',
          registryRow: 'Registry row',
          projectRow: 'Project row'
        },
        faceStatus: {
          clean: 'Clean',
          residue: 'Residue',
          unknown: 'Unknown',
          untouched: 'Untouched'
        },
        residueFree: 'Residue-free',
        allClean: 'Reclaim complete — no residue',
        residueWarning: 'Reclaim incomplete — residue is left to the sweep channel (scheduled scan / manual cleanup); no retry offered',
        operator: 'Operator',
        reclaimedAt: 'Reclaimed At'
      },
      /** Resources (#108 — BFF #128 mirroring aiplatform #489/ADR-0045: resource overview six faces + manual sweep receipt). */
      resource: {
        title: 'Resource Overview',
        /** Sampled freshness (null = never sampled — not zero/NA); the "NA" tag = docker-unreachable round column-level null */
        notSampled: 'Never sampled',
        sampling: 'Sampling…',
        na: 'NA',
        loadError: 'Failed to load resource overview',
        sampledMinutesAgo: 'Sampled {n} min ago',
        sampledHoursAgo: 'Sampled {n} hours ago',
        sampledAtTime: 'Sampled at {time}',
        host: {
          title: 'Host Disk',
          path: 'Anchor path',
          total: 'Total',
          used: 'Used',
          usable: 'Usable',
          usedNote: 'Used is derived as total − usable (slightly differs from the df Used column, which includes reserved blocks)'
        },
        docker: {
          title: 'Docker Usage',
          count: 'Count',
          size: 'Size',
          face: {
            image: 'Images',
            container: 'Containers',
            volume: 'Volumes',
            buildCache: 'Build Cache'
          }
        },
        orphans: {
          title: 'Orphaned Resources',
          container: 'Orphaned containers',
          volume: 'Orphaned volumes',
          note: 'Computed by diffing docker-side ws-<id>/vol-ws-<id> against the registry; the docker system df "reclaimable" basis includes hibernated volumes and never enters this face'
        },
        lost: {
          title: 'Lost (Registered)',
          count: 'Lost workspaces',
          note: 'Flagged only, pending manual decision — the exit is one-click reclaim; registered ≠ orphaned, never auto-cleaned as orphaned'
        },
        lastSweep: {
          title: 'Latest Manual Sweep',
          none: 'No manual sweep yet',
          operator: 'Operator',
          sweptAt: 'Swept At',
          sweptContainers: 'Swept containers',
          sweptVolumes: 'Swept volumes',
          skippedCount: 'Skipped',
          failedCount: 'Failed'
        },
        sweep: {
          action: 'Sweep Now',
          confirmTitle: 'Run manual sweep?',
          confirmContent:
            'Manual sweep reclaims orphaned resources by name (only those created before the grace line); registered resources (incl. hibernated volumes) and resources inside the 10-minute grace window are untouched; failed deletions self-heal on the next scan round. The docker system df "reclaimable" basis is never used.',
          receiptTitle: 'Sweep Receipt',
          done: 'Got it',
          registryUnreachable: 'Registry unreachable — nothing was touched, reported as-is (no retry)',
          operator: 'Operator',
          sweptAt: 'Swept At',
          graceLine: 'Grace line',
          sweptContainers: 'Swept containers',
          sweptVolumes: 'Swept volumes',
          skippedCount: 'Skipped',
          failedCount: 'Failed',
          items: 'Per-item dispositions',
          itemsEmpty: 'No items',
          kind: {
            container: 'Container',
            volume: 'Volume'
          },
          disposition: {
            swept: 'Swept',
            skipped: 'Skipped',
            failed: 'Failed'
          },
          skipReason: {
            registered: 'Registered',
            graceWindow: 'Grace window',
            timestampUnreadable: 'Timestamp unreadable'
          }
        }
      },
      /** Flywheel Stats (#116 — BFF #145 mirroring aiplatform #643/ADR-0058: full-scope group summary cards + paginated project table). */
      flywheel: {
        title: 'Flywheel Stats',
        subtitle: 'Filtered scope (invariant across pages) · Trend view only, no scoring or targets',
        noPermission: 'Missing permission admin:aiplatform:knowledge:read to view flywheel stats',
        loadError: 'Failed to load flywheel stats',
        filter: {
          keyword: 'Project Name Keyword',
          keywordPlaceholder: 'Project name contains'
        },
        summary: {
          withHitTitle: 'With Knowledge Hit',
          withoutHitTitle: 'Without Knowledge Hit',
          projectCount: 'Projects',
          avgModificationRounds: 'Avg Modification Rounds',
          avgMissedRounds: 'Avg Missed Rounds'
        },
        table: {
          title: 'Project Details',
          projectId: 'Project ID',
          projectName: 'Project Name',
          modificationRounds: 'Modification Rounds',
          missedRounds: 'Missed Rounds',
          hitCount: 'Hit Count',
          latestHitAt: 'Latest Hit At',
          hasHit: 'Has Hit'
        },
        hitEnum: {
          yes: 'Hit',
          no: 'No Hit'
        }
      },
      /** Knowledge Observation (#117 — BFF #145 mirroring aiplatform #639: vector health card + retrieval logs). */
      knowledge: {
        noPermission: 'Missing permission admin:aiplatform:knowledge:read to view knowledge observation',
        tab: {
          retrievals: 'Retrieval Traces',
          health: 'Vector Health',
          flywheel: 'Flywheel Stats'
        },
        health: {
          title: 'Vector Service Health',
          reprobe: 'Re-probe',
          status: 'Status',
          available: 'Available',
          unavailable: 'Unavailable',
          unavailableTip: 'Probe failure reports unavailability only and does not block main workflows; use it to distinguish service outage from empty hits below',
          checkedAt: 'Checked At',
          elapsedMs: 'Elapsed',
          loadError: 'Failed to request vector service health probe'
        },
        filter: {
          title: 'Retrieval Log Filters',
          projectId: 'Project ID',
          projectIdPlaceholder: 'Select project (searchable)',
          timeRange: 'Recorded At (Closed Interval)'
        },
        table: {
          title: 'Retrieval Logs',
          id: 'Log ID',
          projectId: 'Project ID',
          projectName: 'Project Name',
          recordedAt: 'Recorded At',
          state: 'Result',
          hits: 'Hits',
          sourceProject: 'Source Project',
          emptyNoHits: 'Search succeeded with no matching items',
          emptyDegraded: 'Vector service unavailable or retrieval degraded'
        },
        stateEnum: {
          hit: 'Hit',
          noHits: 'No Hits',
          degraded: 'Degraded'
        }
      },
      /** Generation run stats (#121 — BFF #147 mirroring aiplatform #677/#682/#683: six read endpoints, one page, one code). */
      runRecords: {
        noPermission: 'Missing permission admin:aiplatform:run-records:read to view generation stats',
        enums: {
          category: {
            timeout: 'bash execution timeout',
            guardRejected: 'Platform guard rejected',
            invalidParams: 'Tool parameter validation failed',
            replacementNotFound: 'Replacement target not found or not unique',
            readOutOfRange: 'Read out of range',
            fileNotFound: 'Target file not found',
            nonUtf8: 'Non UTF-8 text',
            envFailure: 'Environment failure',
            unclassified: 'Unclassified'
          },
          bucket: {
            model: 'Model wait',
            command: 'Command exec',
            tool: 'Other tools',
            platform: 'Platform overhead'
          },
          action: {
            install: 'Install',
            build: 'Build',
            typecheck: 'Typecheck',
            dev: 'Dev server',
            test: 'Test',
            db: 'Database',
            http: 'HTTP',
            script: 'Script',
            other: 'Other'
          },
          ending: {
            natural: 'Natural completion',
            platformInterrupted: 'Platform interrupted',
            unknown: 'Unrecorded'
          },
          runType: {
            generate: 'Generate (initial)',
            fix: 'Fix (iteration)'
          },
          kind: {
            summary: 'Work summary',
            failureLedger: 'Failure ledger'
          }
        },
        effectiveWindow: 'Server-effective window (inclusive):',
        effectiveWindowSuffix: '(window defaults to last 7 days, resolved and echoed by the server)',
        filter: {
          title: 'Filters',
          timeRange: 'Window (inclusive)',
          runType: 'Run Type',
          runTypePlaceholder: 'All (generate + fix)',
          version: 'Platform Version',
          versionPlaceholder: 'Exact version match',
          projectId: 'Project',
          projectIdPlaceholder: 'Select project (searchable, errors only)',
          runKind: 'Record Kind',
          runKindPlaceholder: 'All (errors only)'
        },
        errors: {
          title: 'Error Categories',
          empty: 'No error category data in window',
          category: 'Category',
          count: 'Count',
          projects: 'Projects',
          recovered: 'Recovered',
          wasted: 'Wasted Time (approx)',
          byProject: 'By Project (click to drill down)',
          unclassifiedTitle: 'Top Unclassified Reasons (top 10)',
          unclassifiedEmpty: 'No unclassified errors'
        },
        signals: {
          title: 'Runaway Signals',
          repeatReminders: 'Repeat Reminders',
          errorStreak: 'Error Streak >3',
          todoStuck: 'Todo Item Stuck >30min',
          triggered: 'triggered',
          runsDivider: '/',
          runs: 'judgeable',
          runsUnit: 'runs'
        },
        time: {
          title: 'Time Breakdown',
          empty: 'No time data in window',
          runs: 'Aggregated',
          runsUnit: 'runs',
          total: 'Four-bucket total',
          handbacks: 'Handbacks',
          handbacksUnit: 'times',
          buckets: 'Four Buckets (total & share)',
          commandByAction: 'Commands by Action',
          noCommands: 'No commands in window'
        },
        dist: {
          title: 'Duration & Cost Quantiles',
          empty: 'No quantile data in window',
          runs: 'In quantile window',
          runsUnit: 'runs',
          durationMedian: 'Duration Median',
          medianNote: 'Nearest-rank, not average',
          durationP90: 'Duration P90',
          p90Note: 'Nearest-rank, not average',
          costTitle: 'Cost Quantiles (per currency)',
          costEmpty: 'No cost in window (unpriced etc.)',
          medianShort: 'median',
          p90Short: 'p90',
          costRuns: 'currency runs'
        },
        daily: {
          title: 'Daily Summary',
          empty: 'No runs in window',
          date: 'Date',
          runs: 'Runs',
          byEnding: 'Runs by Ending',
          duration: 'Total Duration',
          cost: 'Total Cost'
        },
        drawer: {
          title: 'Project Run Records',
          projectId: 'Project ID',
          empty: 'No run records for this project',
          createdAt: 'Recorded At',
          runId: 'Run',
          kind: 'Kind',
          ending: 'Ending',
          continued: 'Continued',
          continuedYes: 'Continued',
          continuedNo: 'Not continued',
          stats: 'Per-run Stats (raw digest)',
          legacyNoStats: 'Legacy record without stats (pre-#677)',
          modelCalls: '{n} calls',
          handbacks: '{n} handbacks',
          repeatReminders: '{n} reminders',
          rawStats: 'View raw stats'
        }
      },
      /** Contract domain (#87 batch A T1 — six-state manual undertaking: list / 3-section detail / seven writes). */
      contract: {
        title: 'Contracts',
        detailTitle: 'Contract Detail',
        back: 'Back to Contracts',
        noPermission: 'You do not have permission to view contracts (missing admin:aiplatform:contract:read)',
        loadErrorTitle: 'Failed to load contract detail',
        contractId: 'Contract ID',
        contractNo: 'Contract No.',
        orderId: 'Order ID',
        projectId: 'Project ID',
        projectName: 'Project',
        status: 'Status',
        version: 'Version',
        amount: 'Amount',
        createdAt: 'Created At',
        detail: 'View',
        more: 'Actions',
        needsUpdate: 'Needs Update',
        form: {
          status: 'Status (multi-select)',
          createdRange: 'Created At',
          keyword: 'Keyword',
          keywordPlaceholder: 'Contract No. / Project Name / Owner Display Name',
          orderId: 'Order ID (exact)',
          contractNo: 'Contract No. (exact)'
        },
        statusEnum: {
          preparing: 'Preparing',
          pendingSign: 'Pending Review & Signature',
          signing: 'Signing',
          signed: 'Signed',
          failed: 'Failed or Expired',
          withdrawn: 'Withdrawn or Voided'
        },
        drawer: {
          basic: 'Contract Info',
          scopeSnapshot: 'Scope Snapshot (Frozen)',
          prdSnapshot: 'PRD Confirmed Full Text',
          transitions: 'Action Timeline',
          transitionsEmpty: 'No action traces yet',
          confirmedVersionNo: 'Confirmed Version',
          prdVersionNo: 'PRD Version',
          demoVersionNo: 'Demo Version',
          partyA: 'Party A (Client)',
          partyB: 'Party B (Provider)',
          projectScope: 'Project Scope',
          paymentPlan: 'Payment Plan',
          scopeDeliverables: 'Deliverables',
          scopeAcceptance: 'Acceptance',
          scopeTimeline: 'Timeline',
          partyASigned: 'Party A Signature',
          partyBSigned: 'Party B Signature',
          signedYes: 'Signed',
          signedNo: 'Unsigned'
        },
        action: {
          advance: 'Advance',
          fail: 'Fail / Expire',
          withdraw: 'Withdraw',
          void: 'Void',
          sign: 'Mark Signature',
          record: 'Re-record Draft'
        },
        actionModal: {
          title: 'Contract {action}',
          confirm: 'Confirm {action}',
          tip: 'Contract {contractNo} will perform "{action}". The basis will be recorded.',
          partyA: 'Party A (Client)',
          partyB: 'Party B (Provider)',
          basisPlaceholder: 'Required, up to 1000 characters',
          reasonPlaceholder: 'Reason (required, up to 1000 characters)',
          confirmTitle: 'Confirm {action} Contract',
          confirmTip: 'Contract {contractNo} will perform "{action}", reason: {basis}. This action cannot be undone; the trace will record the reason.',
          confirmAction: 'Confirm {action}'
        },
        recordModal: {
          title: 'Re-record Draft',
          confirm: 'Confirm Re-record',
          tip: 'Contract {contractNo} will be re-recorded under the same number: version +1, needs-update cleared, frozen set re-taken from current order values; the four fields are replaced as a group — empty means unset.',
          partyAPlaceholder: 'Optional, up to 200 characters (Party A)',
          partyBPlaceholder: 'Optional, up to 200 characters (Party B)',
          projectScopePlaceholder: 'Optional, up to 2000 characters (project scope)',
          paymentPlanPlaceholder: 'Optional, up to 2000 characters (payment plan text)',
          basisPlaceholder: 'Required, up to 1000 characters'
        },
        success: {
          advance: 'Contract advanced',
          fail: 'Contract moved to "Failed or Expired"',
          withdraw: 'Contract withdrawn',
          void: 'Contract voided',
          sign: 'Signature recorded',
          record: 'Draft re-recorded'
        }
      },
      providerAccount: {
        title: 'Provider Accounts',
        detailTitle: 'Provider Account Detail',
        back: 'Back to Provider Accounts',
        noPermission: 'No permission to view provider accounts (missing admin:aiplatform:provider-account:read)',
        loadErrorTitle: 'Failed to load provider account',
        detail: 'Detail',
        detailTabs: {
          overview: 'Overview',
          alerts: 'Balance Alerts'
        },
        detailSection: {
          basic: 'Account Profile',
          balance: 'Balance Fields'
        },
        detailAction: {
          traces: 'Change Traces'
        },
        updatedAt: 'Updated At',
        providerKey: 'Provider Account Key',
        vendor: 'Vendor',
        baseUrl: 'Base URL',
        apiKeyMasked: 'apiKey (masked)',
        enabled: 'Status',
        enabledOn: 'Enabled',
        enabledOff: 'Disabled',
        lastWrite: 'Last Write',
        more: 'Actions',
        edit: 'Edit',
        remove: 'Delete',
        traces: 'Traces',
        tracesDrawer: {
          title: 'Provider Account Traces',
          empty: 'No traces yet',
          notConfigured: 'Not configured',
          createTag: 'Created',
          deleteTag: 'Deleted',
          rollback: 'Rollback',
          rollbackTip: 'Opens the edit form prefilled with pre-change values — apiKey traces are masked only, re-enter the full value',
          field: {
            vendor: 'Vendor',
            baseUrl: 'Base URL',
            apiKey: 'apiKey (masked)',
            enabled: 'Enabled'
          }
        },
        create: 'Create Provider Account',
        pull: 'Pull Remote',
        catalogDrawer: {
          title: 'Remote Model Catalog',
          providerLine: 'Provider Account {providerKey}',
          pulledAt: 'Pulled at',
          modelId: 'Model ID',
          name: 'Name',
          status: 'Upstream Status',
          statusActive: 'Active',
          domain: 'Domain',
          inputModalities: 'Input Modalities',
          inputModalitiesPlaceholder: 'Input modalities (prefilled, add/remove/custom)',
          tracked: 'Tracked Configs',
          suggestTag: 'Suggested',
          ingestColumn: 'Ingest (select + config key)',
          configKeyPlaceholder: 'Config key, e.g. doubao-flagship',
          ingest: 'Ingest Selected ({count})',
          ingestSuccess: 'Ingested {count} config(s)',
          staleTitle: 'Stale configs (tracked but absent upstream)',
          staleHint: 'Resolved by upgrading or re-pointing the config',
          errorState: 'Pull failed — upstream error surfaced, retry available',
          retry: 'Retry Pull',
          empty: 'No remote models'
        },
        confirm: {
          delete: 'Delete Provider Account',
          deleteTip: 'Provider account {providerKey} will be deleted (traces survive); rejection occurs if still referenced by model configs or candidate rows — delete or re-point them first.'
        },
        form: {
          createTitle: 'Create Provider Account',
          updateTitle: 'Edit Provider Account',
          createConfirm: 'Create',
          updateConfirm: 'Save',
          providerKey: 'Provider Account Key',
          providerKeyPlaceholder: 'Protocol route prefix, e.g. volcengine',
          vendor: 'Vendor',
          vendorCreatePlaceholder: 'Optional; leave blank = same as provider account key (e.g. deepseek)',
          vendorUpdatePlaceholder: 'Leave blank = keep current ({vendor}); enter new value to change',
          baseUrl: 'Base URL',
          baseUrlPlaceholder: 'Required, e.g. https://ark.cn-beijing.volces.com/api/v3',
          apiKey: 'apiKey',
          apiKeyCreatePlaceholder: 'Optional full value; leave blank = not configured yet',
          apiKeyUpdatePlaceholder: 'Leave blank = keep current; full new value = rotate key',
          enabled: 'Enabled',
          effectTip: 'Key/URL changes take effect immediately, no restart; read side shows mask (last 4) only.'
        },
        success: {
          create: 'Provider account created',
          update: 'Provider account saved',
          delete: 'Provider account deleted'
        },
        balance: {
          setThreshold: 'Set Threshold',
          columns: {
            queryable: 'Balance Query',
            queryableOn: 'Queryable',
            queryableOff: 'Not Queryable',
            amount: 'Balance',
            unqueried: 'Not queried',
            notQueryable: 'Not queryable',
            available: 'Availability',
            availableOn: 'Available',
            availableOff: 'Unavailable',
            threshold: 'Threshold',
            status: 'Balance Status',
            low: 'Low',
            red: 'Red',
            checkedAt: 'Checked At',
            yuan: 'yuan'
          },
          toolbar: {
            refresh: 'Refresh Balances',
            refreshSuccess: 'Balances refreshed',
            traces: 'Settings Traces'
          },
          alert: {
            title: 'Balance Alerts',
            unconfiguredEmail: 'Alert recipient email not configured',
            balanceLabel: 'Balance',
            thresholdLabel: 'Threshold',
            checkedAtLabel: 'Checked At'
          },
          settings: {
            title: 'Balance Alert Recipient',
            currentEmail: 'Current Recipient',
            notConfigured: 'Not configured',
            operator: 'Operator',
            updatedAt: 'Updated At',
            placeholder: 'Alert recipient email',
            save: 'Save',
            clear: 'Clear',
            saved: 'Recipient email saved',
            cleared: 'Recipient email cleared',
            tip: 'Saving blank clears it — alerts will not be emailed; invalid format or missing operator header errors surface verbatim from the backend.'
          },
          thresholdModal: {
            title: 'Set Balance Threshold',
            provider: 'Provider Account',
            threshold: 'Threshold (yuan)',
            placeholder: 'Positive amount, up to 2 decimals',
            confirm: 'Save Threshold',
            success: 'Balance threshold saved',
            tip: 'Threshold must be greater than 0, stored to 2 decimals; the receipt refreshes the row and alerts are re-read.'
          },
          tracesDrawer: {
            title: 'Balance Alert Settings Traces',
            empty: 'No settings traces yet',
            providerKey: 'Account',
            change: 'Change'
          }
        }
      },
      /** Capability config domain (#125 — BFF #149 mirror of aiplatform #708: two capability cards + candidate queue orchestration + traces). */
      capabilityConfig: {
        title: 'Capability Config',
        detailTitle: 'Capability Config Detail',
        back: 'Back to Capability Config',
        loadErrorTitle: 'Failed to load capability config',
        notFoundTitle: 'Capability config not found',
        notFoundTip: 'No capability config found for capability key "{capabilityKey}".',
        detail: 'Detail',
        detailTabs: {
          candidates: 'Candidate Queue',
          traces: 'Orchestration Traces'
        },
        noPermission: 'You do not have permission to view capability config (missing admin:aiplatform:capability-config:read)',
        queueHint: 'Lower priority first; the first candidate is primary; disabled rows are kept in the queue.',
        refresh: 'Refresh Queue',
        refreshSuccess: 'Queue refreshed',
        traces: 'Traces',
        create: 'Add Candidate',
        columns: {
          displayName: 'Capability Name',
          capabilityKey: 'Capability Key',
          candidateCount: 'Candidates',
          primaryCandidate: 'Primary Candidate',
          priority: 'Priority',
          providerKey: 'Account Key',
          vendor: 'Normalized Vendor',
          baseUrl: 'Endpoint',
          apiKeyMasked: 'Masked Key',
          enabled: 'Status',
          lastWrite: 'Writer',
          updatedAt: 'Updated At'
        },
        enabledOn: 'Enabled',
        enabledOff: 'Disabled',
        primaryTag: 'Primary',
        edit: 'Edit',
        remove: 'Delete',
        empty: 'No candidates yet; add one to take effect in ascending priority order.',
        confirm: {
          delete: 'Delete Candidate',
          deleteTip: 'Delete candidate {providerKey} (priority {priority}) from the "{displayName}" queue? Later candidates will shift up.'
        },
        form: {
          createTitle: 'Add Candidate',
          updateTitle: 'Edit Candidate',
          createConfirm: 'Add',
          updateConfirm: 'Save',
          providerKey: 'Account Key',
          providerKeyPlaceholder: 'Required, provider account key, e.g. deepseek (create the provider account row first)',
          providerKeyUpdatePlaceholder: 'Blank = keep current account key ({providerKey})',
          priority: 'Priority',
          priorityCreatePlaceholder: 'Blank = append to tail',
          priorityUpdatePlaceholder: 'Blank = keep current priority ({priority})',
          priorityCreateTip: 'Blank = append to tail; 1..tail+1 = insert (existing candidates shift).',
          priorityUpdateTip: 'Blank = keep current priority; a target priority = move (candidates in between shift).',
          enabled: 'Status',
          enabledCreateTip: 'Enabled by default; disabled rows stay in the queue and are shown as-is.',
          enabledUpdateTip: 'Prefilled with the current value; submitted as the switch value.'
        },
        success: {
          create: 'Candidate added',
          update: 'Candidate saved',
          delete: 'Candidate deleted'
        },
        tracesDrawer: {
          title: 'Orchestration Traces',
          capabilityLine: '{displayName} ({capabilityKey})',
          empty: 'No orchestration traces yet',
          nullValue: '—',
          createTag: 'Added',
          deleteTag: 'Deleted',
          field: {
            priority: 'Priority',
            providerKey: 'Account Key',
            enabled: 'Status'
          }
        }
      },
      /** Moderation counts domain (#126 — BFF #157 mirror of aiplatform #715: weekly-counts single read port). */
      safetyRecord: {
        noPermission: 'You do not have permission to view moderation counts (missing admin:aiplatform:safety-record:read)',
        title: 'Moderation Counts',
        filter: {
          type: 'Moderation Type',
          typePlaceholder: 'All types (no filter)',
          timeRange: 'Time Window'
        },
        typeEnum: {
          inputBlocked: 'User message blocked',
          outputFiltered: 'Response or image blocked',
          overLimitRetry: 'Resent without moderation after limit exceeded',
          unsupportedVendor: 'Not moderated — provider unsupported'
        },
        table: {
          title: 'Weekly Counts',
          weekStart: 'Week Start',
          type: 'Moderation Type',
          count: 'Count'
        },
        empty: 'No moderation count data'
      },
      modelConfig: {
        title: 'Model Configs',
        detailTitle: 'Model Config Detail',
        back: 'Back to Model Configs',
        noPermission: 'No permission to view model configs (missing admin:aiplatform:model-config:read)',
        loadErrorTitle: 'Failed to load model config',
        deletedTitle: 'Config deleted',
        deletedTip: 'This config has been deleted; roll back a trace below to recreate it from old values.',
        detail: 'Detail',
        updatedAt: 'Updated At',
        detailTabs: {
          overview: 'Overview',
          candidates: 'Candidate Queue',
          candidateTraces: 'Orchestration Traces',
          traces: 'Change Traces'
        },
        configKey: 'Config Key',
        providerKey: 'Provider Account',
        modelName: 'Model Name',
        displayName: 'Display Name',
        displayNameFallback: 'No display name; falls back to config key',
        enabled: 'Status',
        enabledOn: 'Enabled',
        enabledOff: 'Disabled',
        thinkingEnabled: 'Deep Thinking',
        thinkingOn: 'On',
        thinkingOff: 'Off',
        inputModalities: 'Input Modalities',
        inputModalitiesEmpty: 'Not set',
        lastWrite: 'Last Write',
        more: 'Actions',
        edit: 'Edit',
        remove: 'Delete',
        candidates: 'Candidates',
        traces: 'Traces',
        tracesDrawer: {
          title: 'Model Config Traces',
          empty: 'No traces yet',
          nullValue: '(none)',
          createTag: 'Created',
          deleteTag: 'Deleted',
          rollback: 'Rollback',
          rollbackTip: 'Opens a prefilled form with pre-change values: edit if the row exists, recreate if deleted; submitting creates a new change',
          field: {
            providerKey: 'Provider Account',
            modelName: 'Model Name',
            displayName: 'Display Name',
            enabled: 'Enabled',
            thinkingEnabled: 'Deep Thinking',
            inputModalities: 'Input Modalities'
          }
        },
        candidatesDrawer: {
          title: 'Candidate Queue',
          configLine: 'Model config {configKey}',
          queueTab: 'Queue',
          tracesTab: 'Traces',
          queueHint: 'Lower priority first; primary/backup = top two. With an empty queue the config row itself is the implicit first candidate.',
          priority: 'Priority',
          primaryTag: 'Primary',
          backupTag: 'Backup',
          providerKey: 'Provider Account',
          modelName: 'Model Name',
          enabled: 'Status',
          enabledOn: 'Enabled',
          enabledOff: 'Disabled',
          lastWrite: 'Last Write',
          create: 'Add Candidate',
          edit: 'Edit',
          remove: 'Delete',
          confirm: {
            delete: 'Delete Candidate',
            deleteTip: 'Candidate {providerKey} × {modelName} will leave the queue (later candidates shift up); the last candidate cannot be deleted — disable the config instead to take the whole queue offline.'
          },
          form: {
            createTitle: 'Add Candidate',
            updateTitle: 'Edit Candidate',
            createConfirm: 'Add',
            updateConfirm: 'Save',
            providerKey: 'Provider Account',
            providerKeyPlaceholder: 'Required, provider account key, e.g. deepseek-2 (create the provider account row first)',
            modelName: 'Model Name',
            modelNamePlaceholder: 'Required, provider account Model ID; provider account × model name is unique within the queue',
            priority: 'Priority',
            priorityPlaceholder: 'Optional, positive integer',
            priorityCreateTip: 'Blank = append to queue tail; 1..tail+1 = insert (existing candidates shift).',
            priorityUpdateTip: 'Blank = keep position; a target priority = move (candidates in between shift).',
            enabled: 'Enabled',
            enabledTip: 'Disabled = excluded from assembly; orthogonal to the config-level switch.'
          },
          tracesDrawer: {
            empty: 'No orchestration traces yet',
            nullValue: '(none)',
            createTag: 'Added',
            deleteTag: 'Removed',
            field: {
              priority: 'Priority',
              providerKey: 'Provider Account',
              modelName: 'Model Name',
              enabled: 'Enabled'
            }
          },
          success: {
            create: 'Candidate added',
            update: 'Candidate saved',
            delete: 'Candidate deleted'
          }
        },
        create: 'Create Config',
        confirm: {
          delete: 'Delete Config',
          deleteTip: 'Config {configKey} will be deleted (traces survive); rejection occurs while referenced by agent configs — rebind or clear bindings first. Disable instead for temporary offline use.'
        },
        form: {
          createTitle: 'Create Config',
          updateTitle: 'Edit Config',
          createConfirm: 'Create',
          updateConfirm: 'Save',
          configKey: 'Config Key',
          configKeyPlaceholder: 'Required, short operator name, e.g. flash / pro',
          providerKey: 'Provider Account Key',
          providerKeyPlaceholder: 'Required, e.g. volcengine (create the provider account first)',
          providerKeyTip: 'Create the provider account before its configs; changing provider account re-points every binding automatically.',
          modelName: 'Model Name',
          modelNamePlaceholder: 'Required, provider account Model ID, e.g. doubao-seed-1-6-250615',
          displayName: 'Display Name',
          displayNamePlaceholder: 'Optional; blank = clear and fall back to config key',
          displayNameTip: 'Blank clears the value (not keep current); upgrade model versions without changing config key or bindings.',
          enabled: 'Enabled',
          disableTip: 'Disabled configs cannot be newly bound; existing references remain. Disable rather than delete for temporary offline use.',
          thinkingEnabled: 'Deep Thinking',
          thinkingTip: 'Off by default = no first-token slowdown; enabling affects first-round latency/quality/tokens — enable per config after testing; takes effect on the next round.',
          inputModalities: 'Input Modalities',
          inputModalitiesPlaceholder: 'Select or type modality tags (custom allowed), e.g. text / image',
          inputModalitiesTip: 'Empty = not set (treated as no image input); clearing and saving sends explicit [] to clear, unchanged save sends current array.'
        },
        success: {
          create: 'Config created',
          update: 'Config saved',
          delete: 'Config deleted'
        }
      },
      /** Data annotation page (#102 — knowledge-line sediment-drafts, 5 endpoints). */
      sedimentDraft: {
        title: 'Annotation Queue',
        noPermission: 'Missing permission admin:aiplatform:sediment-draft:read to view data annotation',
        filterTitle: 'Annotation Queue Filters',
        detailTitle: 'Draft Detail',
        basic: 'Basic Info',
        id: 'Draft Handle',
        kind: 'Kind',
        draftTitle: 'Title',
        summary: 'Summary',
        slot: 'Source Slot',
        projectId: 'Source Project',
        projectName: 'Project Name',
        runId: 'Source Run',
        sourceProjectName: 'Source Project Name',
        sourceVersionNo: 'Source Version',
        sourceCommitHash: 'Source Commit',
        sourceSentence: 'Source Sentence',
        scanVerdict: 'Scan Verdict',
        status: 'Status',
        createdAt: 'Created At',
        detail: 'Detail',
        content: 'Full Content',
        payload: 'Payload',
        payloadEmpty: 'No payload yet (always empty in phase one)',
        trace: {
          title: 'Terminal Trace',
          operator: 'Reviewer',
          reviewedAt: 'Reviewed At',
          rejectReason: 'Reject Reason',
          pending: 'Pending'
        },
        kindLabel: {
          case: 'Case',
          module: 'Module',
          rule: 'Rule'
        },
        slotLabel: {
          main: 'Main Agent',
          executor: 'Run Executor',
          refinement: 'Post-hoc Refinement'
        },
        statusEnum: {
          inflight: 'In-flight',
          activated: 'Activated',
          rejected: 'Rejected'
        },
        verdict: {
          safe: 'Safe',
          caution: 'Caution'
        },
        finding: {
          title: 'Scan Findings',
          empty: 'No findings',
          patternId: 'Pattern',
          severity: 'Severity',
          category: 'Category',
          location: 'Location',
          description: 'Description'
        },
        filter: {
          keyword: 'Keyword',
          keywordPlaceholder: 'Title contains',
          projectIdPlaceholder: 'Select source project (searchable)',
          kindPlaceholder: 'All kinds',
          statusPlaceholder: 'In-flight (default) / clear for all'
        },
        action: {
          activate: 'Activate',
          reject: 'Reject',
          relabel: 'Relabel'
        },
        confirm: {
          target: 'Target: {title}',
          activate: 'Activate Draft',
          activateTip: 'Activate = human-review adoption: flips in-flight to activated with operator trace, and promotes the content verbatim into knowledge materials (no edits, irreversible). Unreviewed drafts are never searchable; material search hits depend on the promotion landing.'
        },
        success: {
          activate: 'Activated — promoted to knowledge material; search hits depend on the promotion landing',
          reject: 'Rejected (terminal, archived)',
          relabel: 'Relabeled to {kind}'
        },
        rejectModal: {
          title: 'Reject Draft',
          reason: 'Reject Reason',
          reasonPlaceholder: 'Archived terminally — a rejection must be justified (required)',
          confirm: 'Reject'
        },
        relabelModal: {
          title: 'Relabel',
          kind: 'Target Kind',
          kindPlaceholder: 'Choose target kind',
          sameKind: 'Selected kind is the current one — same-kind is an idempotent no-op (nothing to submit)',
          confirm: 'Relabel'
        }
      },
      timeBandRule: {
        title: 'Time Band Rules',
        filterTitle: 'Time Band Rule Search',
        id: 'Row ID',
        provider: 'Provider',
        band: 'Band',
        dayMask: 'Days',
        window: 'Window (UTC)',
        effectiveFrom: 'Effective From',
        effectiveTo: 'Effective To',
        operator: 'Operator',
        current: 'Current',
        /** Target reconciliation line shared by rewindow/deactivate confirms (provider + version start). */
        target: 'Target: {provider} · version from {effectiveFrom}',
        /** "Open-ended" tag on receipt rows with effectiveTo null (open/rewindow receipts). */
        receiptOpen: 'Open-ended',
        action: {
          open: 'Open',
          rewindow: 'Rewindow',
          deactivate: 'Deactivate'
        },
        bandEnum: {
          peak: 'Peak',
          valley: 'Valley'
        },
        weekday: {
          mon: 'Mon',
          tue: 'Tue',
          wed: 'Wed',
          thu: 'Thu',
          fri: 'Fri',
          sat: 'Sat',
          sun: 'Sun'
        },
        form: {
          providerPlaceholder: 'Provider match key, e.g. deepseek',
          providerRequired: 'Please enter the provider match key',
          effectiveFrom: 'Effective from (empty = immediate)',
          effectiveFromPlaceholder: 'Empty = effective immediately; future instant = pre-release',
          windowsLabel: 'Time windows (N windows in one order = one rule version)',
          addWindow: 'Add window',
          removeWindow: 'Remove',
          windowBand: 'Band',
          windowStart: 'Start (UTC, inclusive)',
          windowEnd: 'End (UTC, exclusive)',
          crossMidnightHint: 'Windows must not cross midnight (v1) — split 22:00–02:00 into two rows: 22:00–24:00 + 00:00–02:00',
          windowIncomplete: 'Every window needs: band / at least one day / start & end, with start before end'
        },
        openModal: {
          title: 'Open Time Band Rule',
          confirm: 'Confirm Open',
          receiptTitle: 'Open receipt (all rows of the new version)',
          receiptOpened: 'Opened rows',
          receiptNote: 'N windows in one order = one rule version; a pre-release version takes effect at its start instant',
          done: 'Done'
        },
        rewindowModal: {
          title: 'Atomic Rewindow',
          tip: 'The new window list replaces the whole version: none of the closed version windows carry over; closed rows keep their original operator',
          versionTruncated: 'This provider has reached the page-size cap (100 rows); the closed version may not be fully loaded — under whole-version replacement a missing window is silently dropped, so submission is blocked. Clean up old versions first or contact an administrator.',
          confirm: 'Confirm Rewindow',
          receiptTitle: 'Rewindow receipt (close old version + open new one in one transaction)',
          receiptClosed: 'Closed rows (original operator kept)',
          receiptOpened: 'Opened rows',
          receiptNote: 'Closed rows get effectiveTo = new version start; new windows take effect from that start',
          done: 'Done'
        },
        confirm: {
          deactivate: 'Deactivate Time Band Rule',
          deactivateTip: 'Immediately closes all rows of the current version with no successor — the provider ts then matches no window (no band); deactivating a not-yet-effective pre-release version clamps it to an empty interval'
        },
        success: {
          opened: 'Rule version opened',
          rewindowed: 'Rewindowed',
          deactivated: 'Time band rule deactivated'
        }
      }
    }
  },
  form: {
    required: 'Cannot be empty',
    userName: {
      required: 'Please enter user name',
      invalid: 'User name format is incorrect'
    },
    phone: {
      required: 'Please enter phone number',
      invalid: 'Phone number format is incorrect'
    },
    pwd: {
      required: 'Please enter password',
      invalid: '6-18 characters, including letters, numbers, and underscores'
    },
    confirmPwd: {
      required: 'Please enter password again',
      invalid: 'The two passwords are inconsistent'
    },
    code: {
      required: 'Please enter verification code',
      invalid: 'Verification code format is incorrect'
    },
    email: {
      required: 'Please enter email',
      invalid: 'Email format is incorrect'
    }
  },
  dropdown: {
    closeCurrent: 'Close Current',
    closeOther: 'Close Other',
    closeLeft: 'Close Left',
    closeRight: 'Close Right',
    closeAll: 'Close All',
    pin: 'Pin Tab',
    unpin: 'Unpin Tab'
  },
  icon: {
    themeConfig: 'Theme Configuration',
    themeSchema: 'Theme Schema',
    lang: 'Switch Language',
    fullscreen: 'Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    reload: 'Reload Page',
    collapse: 'Collapse Menu',
    expand: 'Expand Menu',
    pin: 'Pin',
    unpin: 'Unpin'
  },
  datatable: {
    itemCount: 'Total {total} items',
    fixed: {
      left: 'Left Fixed',
      right: 'Right Fixed',
      unFixed: 'Unfixed'
    }
  }
};

export default local;
