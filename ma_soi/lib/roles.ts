import { RoleDefinition } from "./types";

export const danLangRoles: RoleDefinition[] = [
  {
    name: "Dân làng",
    level: "Thiện",
    scale: "Dân thường",
    description: "Nhân vật cơ bản nhất, không có khả năng đặc biệt ngoài việc quan sát, suy luận và thảo luận ban ngày để tìm ra Sói.",
    category: "dan_lang",
  },
  {
    name: "Bảo vệ",
    level: "Thiện",
    scale: "Dân thường",
    description: "Mỗi đêm được chọn một người để bảo vệ. Không thể bảo vệ cùng một người trong hai đêm liên tiếp.",
    category: "dan_lang",
  },
  {
    name: "Người gác đêm",
    level: "Thiện",
    scale: "Dân thường (nâng cao)",
    description: "Biết ai đang được bảo vệ. Có khả năng chặn cuộc tấn công của Sói tối đa 3 lần trong game.",
    category: "dan_lang",
  },
  {
    name: "Đồ tể",
    level: "Thiện",
    scale: "Dân thường (nâng cao)",
    description: "Sở hữu 6 miếng thịt, có thể dùng để cứu nhiều người trong một đêm.",
    category: "dan_lang",
  },
  {
    name: "Thầy tu",
    level: "Thiện",
    scale: "Dân thường",
    description: "Mỗi đêm có thể ban phước và bảo vệ 1 người, không cho Sói tấn công hoặc năng lực khác tác động.",
    category: "dan_lang",
  },
  {
    name: "Thợ săn",
    level: "Thiện",
    scale: "Dân thường",
    description: "Nếu bị giết hoặc bị treo cổ, có quyền chọn bắn chết một người đi cùng.",
    category: "dan_lang",
  },
  {
    name: "Tiên tri",
    level: "Thiện",
    scale: "Dân mạnh",
    description: "Mỗi đêm được quyền soi một người để biết họ thuộc phe Sói hay không.",
    category: "dan_lang",
  },
  {
    name: "Thầy đồng",
    level: "Không rõ",
    scale: "Dân mạnh",
    description: "Có thể giao tiếp với người chết và đôi khi hồi sinh một dân làng. Vai trò mang tính rủi ro cao.",
    category: "dan_lang",
  },
  {
    name: "Giám ngục",
    level: "Không rõ",
    scale: "Dân mạnh (nâng cao)",
    description: "Có khả năng giam giữ 2 người chơi để nghe họ nói chuyện hoặc vô hiệu hóa khả năng của họ.",
    category: "dan_lang",
  },
  {
    name: "Kẻ báo thù",
    level: "Không rõ",
    scale: "Dân mạnh (nâng cao)",
    description: "Nếu bị giết, có thể kéo theo một người khác cùng chết.",
    category: "dan_lang",
  },
  {
    name: "Chàng ngốc",
    level: "Không rõ",
    scale: "Không phân loại",
    description: "Khi bị treo cổ sẽ không chết, nhưng mất quyền biểu quyết.",
    category: "dan_lang",
  },
  {
    name: "Người vũ công",
    level: "Không rõ",
    scale: "Không phân loại",
    description: "Mỗi đêm có thể nhảy múa để thu hút sự chú ý, làm gián đoạn hành động của Sói hoặc vai trò khác.",
    category: "dan_lang",
  },
  {
    name: "Người hầu gái",
    level: "Không rõ",
    scale: "Không phân loại",
    description: "Bảo vệ hoặc phục vụ cho một nhân vật quan trọng. Khi nhân vật đó chết, hầu gái mất chức năng.",
    category: "dan_lang",
  },
  {
    name: "Kẻ cướp",
    level: "Không rõ",
    scale: "Không phân loại",
    description: "Có thể cướp quyền năng hoặc vật phẩm của người khác.",
    category: "dan_lang",
  },
  {
    name: "Kẻ say rượu",
    level: "Không rõ",
    scale: "Không phân loại",
    description: "Gây ra sự hỗn loạn. Có thể nhầm lẫn về hành động hoặc bị hạn chế khả năng.",
    category: "dan_lang",
  },
];

export const soiRoles: RoleDefinition[] = [
  {
    name: "Ma Sói thường",
    level: "Ác",
    scale: "Sói cơ bản",
    description: "Ban đêm cùng đồng bọn chọn một người để giết. Ban ngày giả dạng dân làng.",
    category: "soi",
  },
  {
    name: "Sói đầu đàn",
    level: "Ác",
    scale: "Sói đặc biệt",
    description: "Có quyền quyết định cuối cùng khi phe Sói phân vân về mục tiêu tấn công.",
    category: "soi",
  },
  {
    name: "Sói con",
    level: "Ác",
    scale: "Sói đặc biệt",
    description: "Khi bị giết, đêm tiếp theo Sói sẽ được cắn 2 người thay vì 1.",
    category: "soi",
  },
  {
    name: "Sói nguyền",
    level: "Ác",
    scale: "Sói biến thể",
    description: "Ban đầu mang danh nghĩa dân làng, nhưng nếu bị Sói cắn sẽ trở thành Ma Sói.",
    category: "soi",
  },
  {
    name: "Sói phù thủy",
    level: "Ác",
    scale: "Sói nâng cao",
    description: "Ngoài khả năng cắn cùng Sói, có thể sử dụng ma thuật để gây nhiễu.",
    category: "soi",
  },
  {
    name: "Sói hóa sói",
    level: "Ác",
    scale: "Sói nâng cao",
    description: "Có thể hóa sói một dân làng khác để biến họ thành đồng minh.",
    category: "soi",
  },
  {
    name: "Sói thầy đồng",
    level: "Ác",
    scale: "Sói nâng cao",
    description: "Có khả năng giao tiếp với người chết và kiểm soát thông tin sai lệch.",
    category: "soi",
  },
  {
    name: "Sói câm lặng",
    level: "Ác",
    scale: "Sói đặc biệt",
    description: "Vẫn đi săn cùng Sói nhưng ban ngày không được nói hoặc chỉ nói hạn chế.",
    category: "soi",
  },
  {
    name: "Sói ẩn mình",
    level: "Ác",
    scale: "Sói đặc biệt",
    description: "Có khả năng tránh bị soi bởi Tiên tri trong một số lượt.",
    category: "soi",
  },
  {
    name: "Sói nguyền rủa",
    level: "Ác",
    scale: "Sói nâng cao",
    description: "Có thể gieo lời nguyền khiến một vai trò phe dân mất khả năng hoạt động.",
    category: "soi",
  },
];

export const soloRoles: RoleDefinition[] = [
  {
    name: "Cupid (Thần Tình Yêu)",
    level: "Trung lập",
    scale: "Solo tạo liên minh",
    description: "Đêm đầu tiên chọn 2 người thành cặp đôi. Nếu một người chết, người kia cũng chết theo.",
    category: "solo",
  },
  {
    name: "Phù thủy",
    level: "Trung lập",
    scale: "Solo cân bằng",
    description: "Có 2 bình thuốc: 1 cứu người bị Sói cắn, 1 giết một người bất kỳ.",
    category: "solo",
  },
  {
    name: "Kẻ thổi sáo",
    level: "Trung lập",
    scale: "Solo khống chế",
    description: "Mỗi đêm được chọn 2 người để ru ngủ. Khi tất cả đều bị ru ngủ thì thắng.",
    category: "solo",
  },
  {
    name: "Kẻ ăn trộm",
    level: "Trung lập",
    scale: "Solo thay vai",
    description: "Ban đầu nhận 2 lá bài úp, phải chọn 1 để hóa thân thành vai trò đó.",
    category: "solo",
  },
  {
    name: "Già làng",
    level: "Trung lập",
    scale: "Solo trụ cột",
    description: "Cần bị giết 2 lần mới chết. Giúp tăng độ bền cho phe dân.",
    category: "solo",
  },
  {
    name: "Người sói trắng",
    level: "Ác",
    scale: "Solo phản bội",
    description: "Cùng dậy với Sói, nhưng cách đêm được giết thêm một Sói. Thắng khi là người sống sót cuối.",
    category: "solo",
  },
  {
    name: "Người sói hóa hình",
    level: "Trung lập",
    scale: "Solo đặc biệt",
    description: "Có thể giả dạng một người chết bất kỳ để đánh lạc hướng phe dân.",
    category: "solo",
  },
];

export const allRoles: RoleDefinition[] = [...danLangRoles, ...soiRoles, ...soloRoles];

export function getRoleColor(category: string): string {
  switch (category) {
    case "dan_lang": return "text-blue-400";
    case "soi": return "text-red-400";
    case "solo": return "text-purple-400";
    default: return "text-gray-400";
  }
}

export function getRoleBgColor(category: string): string {
  switch (category) {
    case "dan_lang": return "bg-blue-500/20 border-blue-500/30";
    case "soi": return "bg-red-500/20 border-red-500/30";
    case "solo": return "bg-purple-500/20 border-purple-500/30";
    default: return "bg-gray-500/20 border-gray-500/30";
  }
}

export function getRoleEmoji(category: string): string {
  switch (category) {
    case "dan_lang": return "🛡️";
    case "soi": return "🐺";
    case "solo": return "⚡";
    default: return "❓";
  }
}

export const CAN_SEE_DEAD_ROLES = ["Thầy đồng", "Sói thầy đồng"];
