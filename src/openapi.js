module.exports = function buildSpec(baseUrl = process.env.BASE_URL) {
  const err = { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };
  return {
    openapi: '3.0.3',
    info: {
      title: 'Email Tracker API',
      version: '1.0.0',
      description: 'Create tracking pixels for emails and read open statistics. Opens are recorded when an email client loads the pixel image.',
    },
    servers: [{ url: baseUrl }],
    tags: [{ name: 'Pixels' }, { name: 'Tracking' }, { name: 'Replies' }, { name: 'Dashboard' }],
    paths: {
      '/api/pixels': {
        post: {
          tags: ['Pixels'], summary: 'Step 1 - create a tracking pixel (before sending the email)',
          description: 'Takes only the recipient email. Returns a token plus the pixel URL / <img> tag to embed. The parent_id is not known yet; attach it with /api/pixels/link after the email is sent. Every call creates a new pixel.',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreatePixel' } } } },
          responses: {
            201: { description: 'Pixel created', content: { 'application/json': { schema: { $ref: '#/components/schemas/PixelResponse' } } } },
            400: err,
          },
        },
      },
      '/api/pixels/link': {
        post: {
          tags: ['Pixels'], summary: 'Step 2 - link the token to a parent_id (after sending)',
          description: 'Maps the token to the parent_id you received once the email was sent. Idempotent for the same parent_id; 409 if the token is already linked to a different one.',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LinkPixel' } } } },
          responses: {
            200: { description: 'Linked', content: { 'application/json': { schema: { $ref: '#/components/schemas/PixelResponse' } } } },
            400: err, 404: err, 409: err,
          },
        },
      },
      '/t/{token}.gif': {
        get: {
          tags: ['Tracking'], summary: 'Tracking pixel (hit by email clients)',
          description: 'Public. Always returns a 1x1 GIF immediately; an unknown token is silently ignored. Records an open event.',
          parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' }, example: '9f2c1a7e5b3d4c8a90e1f2a3b4c5d6e7' }],
          responses: { 200: { description: '1x1 transparent GIF', content: { 'image/gif': { schema: { type: 'string', format: 'binary' } } } } },
        },
      },
      '/api/parents': {
        get: {
          tags: ['Dashboard'], summary: 'List campaigns (parent_ids) with summary stats',
          description: 'Only linked pixels (with a parent_id) are included. Newest first, max 500.',
          responses: {
            200: { description: 'OK', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/ParentSummary' } } } } },
           
          },
        },
      },
      '/api/replied': {
        post: {
          tags: ['Replies'], summary: 'Record a reply from a recipient',
          description: 'Stores who replied, the reply body, and the follow-up (thread_id) after which the reply came. Shown on the dashboard Replied tab. Every call stores one reply.',
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateReply' } } } },
          responses: {
            201: { description: 'Saved', content: { 'application/json': { schema: { $ref: '#/components/schemas/Reply' } } } },
            400: err,
          },
        },
      },
      '/api/replies': {
        get: {
          tags: ['Replies'], summary: 'List recorded replies, newest first',
          parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 500, default: 200 } }],
          responses: { 200: { description: 'OK', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Reply' } } } } } },
        },
      },
      '/api/parents/{parentId}': {
        get: {
          tags: ['Dashboard'], summary: 'Detailed stats for one parent_id',
          parameters: [{ name: 'parentId', in: 'path', required: true, schema: { type: 'string' }, example: 'newsletter-nov' }],
          responses: {
            200: { description: 'OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/ParentDetail' } } } },
            404: err,
          },
        },
      },
    },
    components: {
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'string' } }, example: { error: 'parent_id is required' } },
        CreatePixel: {
          type: 'object', required: ['email'],
          properties: { email: { type: 'string', format: 'email', example: 'bob@example.com' } },
        },
        LinkPixel: {
          type: 'object', required: ['token', 'parent_id'],
          properties: { token: { type: 'string', example: '9f2c1a7e5b3d4c8a90e1f2a3b4c5d6e7' }, parent_id: { type: 'string', example: 'newsletter-nov' },
            thread_id: { type: 'string', description: 'Optional. Emails sharing a thread_id are grouped together on the dashboard.', example: '<first-message-id@gmail.com>' } },
        },
        CreateReply: {
          type: 'object', required: ['parent_id', 'email', 'message'],
          properties: {
            parent_id: { type: 'string', example: 'newsletter-nov', description: 'The message that was replied to' },
            email: { type: 'string', format: 'email', example: 'bob@example.com', description: 'Who replied' },
            message: { type: 'string', example: 'Sounds good, let us talk Monday.', description: 'Reply body' },
            thread_id: { type: 'string', description: 'Optional. The follow-up after which the reply came.', example: '<first-message-id@gmail.com>' },
          },
        },
        Reply: {
          type: 'object',
          properties: {
            id: { type: 'string' }, parent_id: { type: 'string' }, thread_id: { type: 'string', nullable: true },
            campaign: { type: 'string', description: 'thread_id if set, otherwise parent_id' },
            email: { type: 'string' }, message: { type: 'string' }, repliedAt: { type: 'string', format: 'date-time' },
          },
        },
        PixelResponse: {
          type: 'object',
          properties: {
            token: { type: 'string' }, email: { type: 'string' }, parent_id: { type: 'string', nullable: true, description: 'null until linked' },
            thread_id: { type: 'string', nullable: true, description: 'Group id if linked with a thread_id' },
            pixel_url: { type: 'string', example: 'https://track.example.com/t/9f2c1a7e5b3d4c8a90e1f2a3b4c5d6e7.gif' },
            html: { type: 'string', description: 'Ready-to-paste <img> tag', example: '<img src="https://track.example.com/t/abc.gif" width="1" height="1" alt="" style="display:none" />' },
          },
        },
        ParentSummary: {
          type: 'object',
          properties: {
            parent_id: { type: 'string', description: 'Group id: the thread_id if the emails were grouped, otherwise the parent_id' }, messages: { type: 'integer', description: 'Distinct parent_ids (messages) in the group' }, recipients: { type: 'integer' }, opened: { type: 'integer', description: 'Recipients with at least one open' },
            totalOpens: { type: 'integer' }, createdAt: { type: 'string', format: 'date-time' }, lastOpenedAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        OpenEvent: {
          type: 'object',
          description: 'Location fields are only filled when running on Cloudflare Workers.',
          properties: {
            at: { type: 'string', format: 'date-time' }, ip: { type: 'string' }, userAgent: { type: 'string' },
            source: { type: 'string', enum: ['direct', 'google-proxy', 'apple-proxy', 'yahoo-proxy', 'scanner'], description: 'Proxies fetch images for the reader, so their location is not the reader location' },
            owner: { type: 'boolean', description: 'true if matched OWNER_IPS / OWNER_CITIES; stored but not counted' },
            country: { type: 'string', nullable: true }, region: { type: 'string', nullable: true }, city: { type: 'string', nullable: true },
            lat: { type: 'number', nullable: true }, lon: { type: 'number', nullable: true }, timezone: { type: 'string', nullable: true },
            asn: { type: 'integer', nullable: true }, org: { type: 'string', nullable: true },
          },
        },
        EmailStats: {
          type: 'object',
          properties: {
            email: { type: 'string' }, parent_id: { type: 'string', description: 'The parent_id of this individual email' }, sentAt: { type: 'string', format: 'date-time' }, openCount: { type: 'integer' },
            firstOpenedAt: { type: 'string', format: 'date-time', nullable: true }, lastOpenedAt: { type: 'string', format: 'date-time', nullable: true },
            opens: { type: 'array', description: 'Most recent 20 opens, newest first', items: { $ref: '#/components/schemas/OpenEvent' } },
          },
        },
        ParentDetail: {
          type: 'object',
          properties: {
            parent_id: { type: 'string' }, recipients: { type: 'integer' }, opened: { type: 'integer' }, totalOpens: { type: 'integer' },
            timeline: { type: 'array', items: { type: 'object', properties: { hour: { type: 'string', format: 'date-time' }, opens: { type: 'integer' } } } },
            emails: { type: 'array', items: { $ref: '#/components/schemas/EmailStats' } },
          },
        },
      },
    },
  };
};
