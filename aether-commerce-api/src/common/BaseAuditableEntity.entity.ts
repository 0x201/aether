import { Column, CreateDateColumn, UpdateDateColumn } from "typeorm"

export interface IAuditable {
  createdTime: Date
  createdBy: string
  lastModifiedTime: Date | null
  lastModifiedBy: string | null
}

export class BaseAuditableEntity implements IAuditable {
  @CreateDateColumn({ name: "created_time", type: "timestamp with time zone" })
  createdTime: Date

  @Column({ name: "created_by", default: "", length: 200 })
  createdBy: string

  @UpdateDateColumn({
    name: "last_modified_time",
    type: "timestamp with time zone",
    nullable: true,
  })
  lastModifiedTime: Date | null

  @Column({ name: "last_modified_by", type: "varchar", nullable: true, length: 200 })
  lastModifiedBy: string | null
}
