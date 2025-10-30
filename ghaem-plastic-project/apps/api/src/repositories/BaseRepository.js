/**
 * Base Repository
 * Generic repository pattern for MongoDB models
 */
export class BaseRepository {
  constructor(model) {
    this.model = model;
  }

  async findById(id) {
    return await this.model.findById(id);
  }

  async findOne(filter) {
    return await this.model.findOne(filter);
  }

  async find(filter = {}, options = {}) {
    const { page = 1, limit = 10, sort = { createdAt: -1 }, select } = options;
    
    const skip = (page - 1) * limit;
    
    let query = this.model.find(filter).sort(sort).skip(skip).limit(limit);
    
    if (select) {
      query = query.select(select);
    }
    
    const [data, total] = await Promise.all([
      query.exec(),
      this.model.countDocuments(filter)
    ]);
    
    return {
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  async create(data) {
    return await this.model.create(data);
  }

  async update(id, data) {
    return await this.model.findByIdAndUpdate(id, data, { new: true, runValidators: true });
  }

  async delete(id) {
    return await this.model.findByIdAndDelete(id);
  }

  async count(filter = {}) {
    return await this.model.countDocuments(filter);
  }

  async exists(filter) {
    return await this.model.exists(filter);
  }

  async aggregate(pipeline) {
    return await this.model.aggregate(pipeline);
  }
}

export default BaseRepository;
